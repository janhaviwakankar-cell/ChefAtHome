let allChefsData = []; // Master list to store fetched chefs

document.addEventListener('DOMContentLoaded', () => {
    // 1. Auth Guard & User Info
    const userStr = localStorage.getItem('user');
    if (!userStr) {
        window.location.href = 'login.html';
        return;
    }
    const user = JSON.parse(userStr);
    
    // Update Navbar Info
    const nameDisplay = document.getElementById('userNameDisplay');
    const avatarDisplay = document.getElementById('userAvatar');
    
    if(nameDisplay) nameDisplay.innerText = user.name;
    if(avatarDisplay) avatarDisplay.innerText = user.name.charAt(0).toUpperCase();

    // 2. Fetch Chefs
    loadChefs();
    
    // 3. Setup Search Listener
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase();
            handleSearch(searchTerm);
        });
    }

    // 4. Setup Logout Modal Listener
    const confirmBtn = document.getElementById('confirmLogoutBtn');
    if(confirmBtn) {
        confirmBtn.addEventListener('click', performLogout);
    }
});

// --- FETCH DATA ---
async function loadChefs() {
    const grid = document.getElementById('chefsGrid');
    const countSpan = document.getElementById('chef-count');
    
    try {
        const res = await fetch('http://localhost:3000/api/chefs');
        allChefsData = await res.json(); // Store in global variable
        
        // Initial Render
        renderChefs(allChefsData);

    } catch (err) {
        console.error(err);
        grid.innerHTML = '<p style="color:#ef4444; text-align:center;">Server connection failed.</p>';
    }
}

// --- RENDER LOGIC ---
function renderChefs(chefsToRender) {
    const grid = document.getElementById('chefsGrid');
    const countSpan = document.getElementById('chef-count');

    // Update Count
    if(countSpan) countSpan.innerText = chefsToRender.length;

    // Empty State Check
    if (chefsToRender.length === 0) {
        grid.innerHTML = `
            <div class="loading-state">
                <i class="fas fa-search" style="font-size:2rem; margin-bottom:15px; opacity:0.5;"></i>
                <p>No chefs found matching your search.</p>
            </div>`;
        return;
    }

    // Generate HTML
    grid.innerHTML = chefsToRender.map(chef => {
        const avatar = `https://ui-avatars.com/api/?name=${chef.name.replace(" ", "+")}&background=random`;
        const profile = chef.chefProfile || {};
        
        // Rating
        const rating = profile.rating || 0;
        const reviewCount = profile.reviewCount || 0;
        
        // Online Status
        const isOnline = profile.isOnline === true;
        
        // Logic for badges and buttons
        const statusBadge = isOnline 
            ? `<div class="status-badge online"><span class="pulse"></span> Online</div>`
            : `<div class="status-badge offline"><i class="far fa-clock"></i> Offline</div>`;
        
        const btnState = isOnline ? '' : 'disabled';
        const btnText = isOnline ? 'View Profile' : 'Unavailable';
        const imgFilter = isOnline ? '' : 'filter: grayscale(100%);';

        // Menu/Specialties
        const specialties = profile.menu && profile.menu.length > 0 
            ? profile.menu.slice(0, 2).map(d => d.name).join(", ") 
            : "Multi-Cuisine";

        return `
        <div class="chef-card">
            <div class="card-img-wrapper">
                <img src="${avatar}" alt="${chef.name}" style="${imgFilter}">
                ${statusBadge}
            </div>
            
            <div class="card-content">
                <div class="card-title">
                    <h3>Chef ${chef.name}</h3>
                    <div class="rating-pill">
                        <i class="fas fa-star"></i> ${rating > 0 ? rating : 'New'}
                        <span style="color:#64748b">(${reviewCount})</span>
                    </div>
                </div>
                
                <span class="specialty"><i class="fas fa-utensils" style="margin-right:5px; color:var(--brand-orange)"></i> ${specialties}</span>
                
                <div class="card-footer">
                    <span class="price">₹${profile.hourlyRate || 500}<small>/hr</small></span>
                    <button class="btn-view" ${btnState} onclick="viewChefProfile('${chef._id}')">
                        ${btnText}
                    </button>
                </div>
            </div>
        </div>
        `;
    }).join('');
}

// --- SEARCH FILTER LOGIC ---
function handleSearch(term) {
    if(!term) {
        // If search is empty, show all
        renderChefs(allChefsData);
        return;
    }

    const filtered = allChefsData.filter(chef => {
        const nameMatch = chef.name.toLowerCase().includes(term);
        
        // Also search in their menu items (e.g., searching "Pizza" should show Italian chefs)
        const menuMatch = chef.chefProfile.menu && chef.chefProfile.menu.some(dish => 
            dish.name.toLowerCase().includes(term)
        );

        return nameMatch || menuMatch;
    });

    renderChefs(filtered);
}

// Navigate to Profile
window.viewChefProfile = function(chefId) {
    localStorage.setItem('selectedChefId', chefId);
    window.location.href = 'chef-profile.html';
}

// --- LOGOUT MODAL FUNCTIONS ---
window.openLogoutModal = function() {
    document.getElementById('logoutModal').classList.remove('hidden');
}

window.closeLogoutModal = function() {
    document.getElementById('logoutModal').classList.add('hidden');
}

function performLogout() {
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}