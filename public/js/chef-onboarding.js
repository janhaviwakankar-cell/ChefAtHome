// Data Store to hold values across steps
let onboardingData = {
    userId: null,
    idFile: null,
    bio: "",
    experience: 0,
    hourlyRate: 0,
    menu: []
};

// Check if user is logged in
document.addEventListener('DOMContentLoaded', () => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
        window.location.href = 'login.html';
        return;
    }
    const user = JSON.parse(userStr);
    onboardingData.userId = user.id;
    console.log("Logged in User ID:", onboardingData.userId);
});

// --- NAVIGATION LOGIC ---
function nextStep(stepNumber) {
    // Hide all steps
    document.querySelectorAll('.form-step').forEach(el => el.classList.add('hidden'));
    
    // Show requested step
    document.getElementById(`step${stepNumber}`).classList.remove('hidden');
    
    // Update Header Text
    document.getElementById('stepCount').innerText = stepNumber;
    
    // Update Progress Bar
    const percent = (stepNumber / 3) * 100;
    document.getElementById('progressBar').style.width = `${percent}%`;

    // Save Data from previous steps
    saveCurrentStepData(stepNumber - 1);
}

function saveCurrentStepData(prevStep) {
    if (prevStep === 1) {
        const fileInput = document.getElementById('fileInput');
        if (fileInput.files.length > 0) {
            onboardingData.idFile = fileInput.files[0];
            
            // Show preview UI
            document.getElementById('dropZone').classList.add('hidden');
            document.getElementById('filePreview').classList.remove('hidden');
            document.getElementById('fileName').innerText = fileInput.files[0].name;
        }
    }
    else if (prevStep === 2) {
        // We select the inputs specifically by their placeholder or order
        // Note: In your HTML, inputs don't have IDs, so we use precise selectors
        const rateInput = document.querySelector('#step2 input[placeholder="e.g. 500"]');
        const expInput = document.querySelector('#step2 input[placeholder="e.g. 5"]');
        const bioInput = document.querySelector('#step2 textarea');

        if(rateInput) onboardingData.hourlyRate = rateInput.value;
        if(expInput) onboardingData.experience = expInput.value;
        if(bioInput) onboardingData.bio = bioInput.value;

        console.log("Step 2 Data Saved:", onboardingData);
    }
}

// --- FILE UPLOAD UI ---
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');

if(dropZone && fileInput) {
    dropZone.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            saveCurrentStepData(1);
        }
    });
}

// --- MENU LOGIC (Step 3) ---
const addDishBtn = document.querySelector('.btn-icon-add');
const dishContainer = document.querySelector('.added-dishes');

if(addDishBtn) {
    addDishBtn.addEventListener('click', () => {
        const inputs = document.querySelectorAll('.dish-inputs input');
        // Inputs: [0] = Name, [1] = Price
        const name = inputs[0].value;
        const price = inputs[1].value;

        if (name && price) {
            // Add to array
            onboardingData.menu.push({ name, price });

            // Add visual tag
            const tag = document.createElement('div');
            tag.className = 'dish-tag';
            tag.innerHTML = `${name} - ₹${price} <i class="fas fa-times"></i>`;
            
            // Add click listener for removing
            tag.querySelector('i').addEventListener('click', function() {
                removeDish(this, name);
            });
            
            dishContainer.appendChild(tag);

            // Clear inputs
            inputs[0].value = '';
            inputs[1].value = '';
        } else {
            alert("Please enter both dish name and price");
        }
    });
}

function removeDish(iconElement, dishName) {
    iconElement.parentElement.remove();
    onboardingData.menu = onboardingData.menu.filter(d => d.name !== dishName);
}

// --- FINAL SUBMIT ---
async function finishOnboarding() {
    console.log("Submitting Data:", onboardingData);

    const formData = new FormData();
    formData.append('userId', onboardingData.userId);
    formData.append('idProof', onboardingData.idFile); 
    formData.append('bio', onboardingData.bio);
    formData.append('experience', onboardingData.experience);
    formData.append('hourlyRate', onboardingData.hourlyRate);
    formData.append('menu', JSON.stringify(onboardingData.menu));

    const btn = document.querySelector('#step3 .btn-glow');
    const originalText = btn.innerText;
    btn.innerText = "Submitting...";

    try {
        // FIXED PORT: Using 3000 to match your server logs
        const res = await fetch('http://localhost:3000/api/chef/onboard', {
            method: 'POST',
            body: formData
        });

        const data = await res.json();

        if (res.ok) {
            // Show Success Screen
            document.querySelectorAll('.form-step').forEach(el => el.classList.add('hidden'));
            document.getElementById('successStep').classList.remove('hidden');
        } else {
            alert(data.msg || "Submission Failed");
            btn.innerText = originalText;
        }
    } catch (err) {
        console.error("Submission Error:", err);
        alert("Server Connection Failed. Ensure server is running on Port 3000.");
        btn.innerText = originalText;
    }
}