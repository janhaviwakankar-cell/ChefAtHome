let selectedDishes = [];
let chefHourlyRate = 500;
let chefIngredientCost = 300; 

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Get the Chef ID
    const chefId = localStorage.getItem('selectedChefId');
    const userStr = localStorage.getItem('user');

    // 2. Auth Check & Avatar Init
    if (userStr) {
        const user = JSON.parse(userStr);
        const avatarEl = document.getElementById('navUserAvatar');
        if(avatarEl) {
            avatarEl.innerText = user.name ? user.name.charAt(0).toUpperCase() : 'U';
        }
    } else {
        window.location.href = 'login.html';
        return;
    }

    if (!chefId) {
        alert("No chef selected");
        window.location.href = 'dashboard.html';
        return;
    }

    // 3. Fetch Chef Details
    try {
        const res = await fetch(`http://localhost:3000/api/user/${chefId}`);
        const chef = await res.json();
        renderProfile(chef);
        loadReviews(chefId);
    } catch (err) {
        console.error(err);
    }
    
    // 4. Attach Event Listeners IMMEDIATELY
    attachPriceListeners();
    
    // 5. Initialize Slider Background (Visual Trail)
    updateSliderBackground(document.getElementById('guestRange'));
});

// --- LOGOUT ---
window.performLogout = function() {
    if(confirm("Are you sure you want to log out?")) {
        localStorage.removeItem('user');
        window.location.href = 'index.html';
    }
}

function renderProfile(user) {
    const profile = user.chefProfile;

    // --- 1. POPULATE HEADER ---
    document.getElementById('chefNameHeading').innerText = `Chef ${user.name}`;
    document.querySelector('.bio').innerText = profile.bio || "Specializing in home-cooked authentic meals.";
    
    const avatar = `https://ui-avatars.com/api/?name=${user.name.replace(" ", "+")}&background=random`;
    document.getElementById('headerAvatar').src = avatar;

    const ratingVal = profile.rating ? profile.rating : "New";
    document.getElementById('chefRatingVal').innerText = ratingVal;
    document.getElementById('chefReviewCount').innerText = profile.reviewCount || 0;

    // --- 2. PRICING VARIABLES ---
    chefHourlyRate = profile.hourlyRate || 500;
    chefIngredientCost = profile.ingredientsCost || 300;

    document.getElementById('chefRateDisplay').innerText = chefHourlyRate;
    const ingLabel = document.getElementById('ingCostLabel');
    if(ingLabel) ingLabel.innerText = `+₹${chefIngredientCost}/guest`;

    // --- 3. RENDER MENU (NEW CARD FORMAT) ---
    const dishContainer = document.getElementById('dishSelectionContainer');
    const specialtiesContainer = document.getElementById('specialtiesContainer');
    
    if (dishContainer && profile.menu) {
        if(profile.menu.length === 0) {
            dishContainer.innerHTML = '<p class="text-muted-sm">Chef has not added dishes yet.</p>';
            dishContainer.style.display = 'block'; 
        } else {
            // Render Interactive Cards
            dishContainer.innerHTML = profile.menu.map((dish) => `
                <div class="dish-card" onclick="toggleDish(this, '${dish.name}', ${dish.price})">
                    <div class="dish-check"><i class="fas fa-check"></i></div>
                    <span class="dish-name">${dish.name}</span>
                    <span class="dish-price">${dish.price > 0 ? '+₹' + dish.price : 'Included'}</span>
                </div>
            `).join('');

            // Render Specialties (Visual Tags)
            if(specialtiesContainer) {
                specialtiesContainer.innerHTML = profile.menu.slice(0, 4).map(dish => `
                    <div class="stat-pill" style="margin-bottom:8px; display:inline-flex;">
                        <i class="fas fa-utensils text-orange"></i> ${dish.name}
                    </div>
                `).join(' ');
            }
        }
    }

    // --- 4. INITIAL CALCULATION ---
    updateTotal();
}

// --- LOAD REVIEWS ---
async function loadReviews(chefId) {
    const list = document.getElementById('reviewsList');
    try {
        const res = await fetch(`http://localhost:3000/api/chefs/${chefId}/reviews`);
        const reviews = await res.json();

        if (reviews.length === 0) {
            list.innerHTML = '<p class="text-muted-sm" style="text-align:center;">No reviews yet.</p>';
            return;
        }

        list.innerHTML = reviews.map(r => {
            let starsHtml = '';
            for(let i=1; i<=5; i++) {
                if(i <= r.review.rating) starsHtml += '<i class="fas fa-star"></i>';
                else starsHtml += '<i class="far fa-star" style="opacity:0.3;"></i>';
            }

            return `
            <div class="review-card">
                <div class="review-head">
                    <span class="review-user">${r.customer.name}</span>
                    <span class="review-stars">${starsHtml}</span>
                </div>
                <p class="review-text">"${r.review.comment}"</p>
            </div>
            `;
        }).join('');

    } catch (err) {
        console.error("Error loading reviews:", err);
    }
}

// --- TOGGLE DISH CARD ---
window.toggleDish = function(element, name, price) {
    const isSelected = element.classList.contains('active');
    
    if (isSelected) {
        selectedDishes = selectedDishes.filter(d => d.name !== name);
        element.classList.remove('active');
    } else {
        selectedDishes.push({ name, price });
        element.classList.add('active');
    }
}

// --- SLIDER VISUALS & LISTENERS ---
function attachPriceListeners() {
    const guestInput = document.getElementById('guestRange');
    const ingCheck = document.getElementById('ingredientsCheck');

    if(guestInput) {
        // 'input' fires continuously while dragging
        guestInput.addEventListener('input', (e) => {
            // 1. Update Text
            document.getElementById('guestDisplay').innerText = e.target.value + " People";
            
            // 2. Update Orange Trail
            updateSliderBackground(e.target);
            
            // 3. Update Price
            updateTotal(); 
        });
    }

    if(ingCheck) {
        ingCheck.addEventListener('change', updateTotal);
    }
}

// Helper to create the "Orange Trail" effect
function updateSliderBackground(slider) {
    if(!slider) return;
    const min = slider.min ? parseInt(slider.min) : 0;
    const max = slider.max ? parseInt(slider.max) : 100;
    const val = slider.value ? parseInt(slider.value) : 0;
    
    const percentage = ((val - min) / (max - min)) * 100;
    
    // Updates the background gradient to stop exactly at the thumb
    slider.style.background = `linear-gradient(to right, var(--brand-orange) 0%, var(--brand-orange) ${percentage}%, #334155 ${percentage}%, #334155 100%)`;
}

// --- CALCULATION LOGIC ---
function updateTotal() {
    const guestInput = document.getElementById('guestRange');
    const ingCheck = document.getElementById('ingredientsCheck');
    
    if(!guestInput || !ingCheck) return;

    const guests = parseInt(guestInput.value) || 4;
    const includeIngredients = ingCheck.checked;

    const STANDARD_HOURS = 4; 
    const chefFee = chefHourlyRate * STANDARD_HOURS;

    let ingredientFee = 0;
    if (includeIngredients) {
        ingredientFee = chefIngredientCost * guests;
    }

    const total = chefFee + ingredientFee;

    // Update UI
    document.getElementById('feeDisplay').innerText = `₹${chefFee}`;
    
    const ingRow = document.getElementById('ingredientRow');
    if(ingRow) {
        if(includeIngredients) {
            ingRow.classList.remove('hidden');
            document.getElementById('ingredientDisplay').innerText = `₹${ingredientFee}`;
        } else {
            ingRow.classList.add('hidden');
        }
    }

    document.getElementById('totalDisplay').innerText = `₹${total}`;
}

// --- SUBMIT BOOKING ---
const bookingForm = document.getElementById('bookingForm');
if (bookingForm) {
    bookingForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const userStr = localStorage.getItem('user');
        if(!userStr) { 
            alert("Please login to book a chef");
            window.location.href = 'login.html'; 
            return; 
        }
        const user = JSON.parse(userStr);
        const chefId = localStorage.getItem('selectedChefId');
        const date = document.getElementById('dateInput').value;
        const guests = document.getElementById('guestRange').value;
        const totalText = document.getElementById('totalDisplay').innerText.replace('₹', '');
        const includeIngredients = document.getElementById('ingredientsCheck').checked;

        if (!date) { alert("Please select a date"); return; }

        const btn = bookingForm.querySelector('button');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Processing...';
        btn.disabled = true;

        try {
            const res = await fetch('http://localhost:3000/api/bookings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    customerId: user.id,
                    chefId: chefId,
                    date,
                    hours: 4, 
                    guests,
                    totalPrice: parseInt(totalText),
                    dishes: selectedDishes, 
                    includeIngredients: includeIngredients
                })
            });

            if(res.ok) {
                btn.innerHTML = '<i class="fas fa-check"></i> Request Sent!';
                btn.style.background = '#22c55e';
                setTimeout(() => window.location.href = 'bookings.html', 1000);
            } else {
                alert("Failed to create booking");
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
        } catch(err) {
            console.error(err);
            alert("Server error");
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    });
}