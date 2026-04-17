// --- STATE ---
let pendingChefs = [];
let currentReviewId = null;

// --- DOM ELEMENTS ---
const verificationList = document.getElementById('verificationsList'); // Note: ID matched to HTML
const modal = document.getElementById('docModal');

// --- INITIAL RENDER ---
document.addEventListener('DOMContentLoaded', () => {
    // 1. Auth Check
    const userStr = localStorage.getItem('user');
    if(!userStr) { window.location.href = 'login.html'; return; }
    
    const user = JSON.parse(userStr);
    if(user.role !== 'admin') {
        alert("Access Denied");
        window.location.href = 'index.html';
        return;
    }

    // 2. Initial Data Load
    loadStats();
    loadVerifications();
});

// --- NAVIGATION LOGIC ---
window.switchView = function(viewName) {
    // A. Update Sidebar UI
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    event.currentTarget.classList.add('active');

    // B. Show Correct Section
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    document.getElementById(`view-${viewName}`).classList.add('active');

    // C. Fetch Data on Demand
    if(viewName === 'overview') loadStats();
    if(viewName === 'verifications') loadVerifications();
    if(viewName === 'users') loadUsers();
    if(viewName === 'messages') loadMessages();
}

// =========================================================
// DATA LOADERS
// =========================================================

// 1. OVERVIEW STATS
async function loadStats() {
    try {
        const res = await fetch('http://localhost:3000/api/admin/stats');
        const data = await res.json();
        
        // Use '0' if data is missing to avoid "undefined" text
        document.getElementById('statRevenue').innerText = `₹${(data.totalRevenue || 0).toLocaleString()}`;
        document.getElementById('statBookings').innerText = data.activeCount || 0;
        document.getElementById('statChefs').innerText = data.chefCount || 0;
    } catch(err) { console.error("Stats Error:", err); }
}

// 2. VERIFICATIONS (Your existing logic, refined)
async function loadVerifications() {
    const list = document.getElementById('verificationsList');
    list.innerHTML = '<p style="color:#666;">Loading...</p>';

    try {
        const res = await fetch('http://localhost:3000/api/admin/pending');
        pendingChefs = await res.json();

        // Update Sidebar Badge
        const badge = document.querySelector('.badge-count');
        if(badge) badge.innerText = pendingChefs.length || '';

        if(!pendingChefs || pendingChefs.length === 0) {
            list.innerHTML = '<div style="text-align:center; padding:30px; color:#777; background:rgba(255,255,255,0.02); border-radius:8px;">No pending verifications.</div>';
            return;
        }

        list.innerHTML = pendingChefs.map(chef => `
            <div style="background:#1e293b; padding:20px; border-radius:12px; margin-bottom:15px; border:1px solid rgba(255,255,255,0.05); display:flex; justify-content:space-between; align-items:center;">
                <div style="display:flex; align-items:center; gap:15px;">
                    <img src="https://ui-avatars.com/api/?name=${chef.name.replace(" ", "+")}" style="width:40px; height:40px; border-radius:50%;">
                    <div>
                        <h4 style="margin:0; color:white;">${chef.name}</h4>
                        <p style="margin:0; color:#94a3b8; font-size:0.85rem;">Joined: ${new Date(chef.createdAt).toLocaleDateString()}</p>
                    </div>
                </div>
                <div>
                    <button class="btn-action" onclick="openVerifyModal('${chef._id}')" style="background:var(--brand-orange); color:white; border:none; padding:8px 15px; border-radius:6px; cursor:pointer;">Review Application</button>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error("Error fetching chefs:", error);
        list.innerHTML = '<p style="color:red;">Error loading data.</p>';
    }
}

// 3. USER BASE
async function loadUsers() {
    const tbody = document.getElementById('usersTableBody');
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#666;">Loading users...</td></tr>';
    
    try {
        const res = await fetch('http://localhost:3000/api/admin/users');
        const users = await res.json();
        
        tbody.innerHTML = users.map(u => `
            <tr>
                <td style="display:flex; align-items:center; gap:10px;">
                    <div style="width:30px; height:30px; background:#334155; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:0.8rem;">${u.name.charAt(0)}</div>
                    ${u.name}
                </td>
                <td>${u.email}</td>
                <td>
                    <span style="padding:4px 10px; border-radius:12px; font-size:0.75rem; background:${u.role === 'chef' ? 'rgba(255,107,53,0.2); color:#ff6b35;' : 'rgba(255,255,255,0.1); color:#ccc;'}">
                        ${u.role.toUpperCase()}
                    </span>
                </td>
                <td style="color:#64748b;">${new Date(u.createdAt).toLocaleDateString()}</td>
            </tr>
        `).join('');
    } catch(err) { console.error(err); }
}

// 4. MESSAGES
async function loadMessages() {
    const container = document.getElementById('messagesContainer');
    container.innerHTML = '<p style="color:#666;">Loading messages...</p>';

    try {
        const res = await fetch('http://localhost:3000/api/admin/messages');
        const msgs = await res.json();

        if(msgs.length === 0) {
            container.innerHTML = '<p style="text-align:center; color:#777; padding:20px;">No messages received.</p>';
            return;
        }

        container.innerHTML = msgs.map(m => `
            <div style="background:#1e293b; padding:20px; border-radius:12px; margin-bottom:15px; border:1px solid rgba(255,255,255,0.05);">
                <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
                    <div style="color:white; font-weight:600;">${m.name} <span style="color:#64748b; font-weight:normal; margin-left:5px;">&lt;${m.email}&gt;</span></div>
                    <div style="color:#64748b; font-size:0.85rem;">${new Date(m.date).toLocaleDateString()}</div>
                </div>
                <p style="color:#cbd5e1; line-height:1.5; margin:0;">${m.message}</p>
            </div>
        `).join('');
    } catch(err) { console.error(err); }
}

// =========================================================
// MODAL & ACTIONS
// =========================================================

window.openVerifyModal = function(id) {
    currentReviewId = id;
    const chef = pendingChefs.find(c => c._id === id);
    if (!chef) return;
    
    // 1. Populate Modal Data
    document.getElementById('modalName').innerText = chef.name;
    document.getElementById('modalAvatar').src = "https://ui-avatars.com/api/?name=" + chef.name.replace(" ", "+");
    
    // 2. Handle Document Image
    const docImgBox = document.querySelector('.doc-img-box img');
    
    if (chef.chefProfile && chef.chefProfile.documents && chef.chefProfile.documents.length > 0) {
        let rawPath = chef.chefProfile.documents[0].filePath;
        // Fix Windows paths (\ to /)
        const cleanPath = rawPath.replace(/\\/g, "/"); 
        docImgBox.src = `http://localhost:3000/${cleanPath}`;
    } else {
        docImgBox.src = "https://placehold.co/600x400/000000/FFF?text=No+Document+Found";
    }
    
    // 3. Show Modal
    if(modal) modal.classList.remove('hidden');
}

window.closeModal = function() {
    if(modal) modal.classList.add('hidden');
    currentReviewId = null;
}

// ACTION: APPROVE
window.approveChef = async function() {
    if (!currentReviewId) return;
    
    const btn = document.querySelector('.btn-approve');
    const originalText = btn.innerText;
    btn.innerText = "Processing...";
    
    try {
        const res = await fetch(`http://localhost:3000/api/admin/approve/${currentReviewId}`, { method: 'PUT' });
        
        if (res.ok) {
            loadVerifications(); // Refresh list
            loadStats(); // Refresh count
            closeModal();
            alert("Chef Approved Successfully!");
        } else {
            alert("Failed to approve chef.");
        }
    } catch (error) {
        console.error(error);
        alert("Server Error");
    } finally {
        btn.innerText = originalText;
    }
}

// ACTION: REJECT
window.rejectChef = async function() {
    if (!currentReviewId) return;
    
    if(confirm("Are you sure you want to REJECT and DELETE this application?")) {
        try {
            const res = await fetch(`http://localhost:3000/api/admin/reject/${currentReviewId}`, { method: 'DELETE' });
            if (res.ok) {
                loadVerifications();
                loadStats();
                closeModal();
            }
        } catch (error) { console.error(error); }
    }
}

// LOGOUT
window.logout = function() {
    localStorage.clear();
    window.location.href = 'index.html';
}