// ===== 1. SUPABASE CONFIGURATION (REAL CONNECTION) =====
const SUPABASE_URL = "https://olmziguzyzkxrxtoqist.supabase.co"; // TODO: Apna Real URL dalein
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9sbXppZ3V6eXpreHJ4dG9xaXN0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4ODI2NDIsImV4cCI6MjA5NzQ1ODY0Mn0.HS6vA4-nzCBCZyCl8ana3q_JpRzEojCVnBn8keR4BEA";      // TODO: Apni Real Key dalein

const supabaseHeaders = {
    "apikey": SUPABASE_ANON_KEY,
    "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
    "Prefer": "return=representation"
};

// ===== 2. DOM ELEMENTS =====
const sections = document.querySelectorAll('.pg');
const navLinks = document.querySelectorAll('#nv .nlink');
const pageTitle = document.getElementById('ttl');
const conditionsTableBody = document.querySelector('#cond table tbody');
const totalConditionsBadge = document.getElementById('s1');

// Modal Elements
const modal = document.getElementById('ov');
const modalTitle = modal.querySelector('h3');
const inputName = modal.querySelector('input[placeholder*="जैसे: जोड़ों का दर्द"]');
const selectCategory = modal.querySelector('input[placeholder*="Tag/Category"]'); // Isko niche handle kiya hai dropdown mapping ke liye
const inputPrice = modal.querySelector('input[placeholder="₹1,800/माह"]');
const txtDescription = modal.querySelector('textarea');
const inputVideo = modal.querySelector('input[placeholder*="youtube.com"]');
const chkLive = document.getElementById('lv');

let currentEditingId = null; // Track karega ki Edit chal raha hai ya Add New

// ===== 3. SIDEBAR TABS NAVIGATION SYSTEM =====
navLinks.forEach(link => {
    link.addEventListener('click', () => {
        const targetPage = link.getAttribute('data-p');
        if (targetPage) go(targetPage);
    });
});

function go(pageId) {
    // Active Link aur Section switch karein
    navLinks.forEach(l => l.classList.remove('on'));
    sections.forEach(s => s.classList.remove('on'));

    const activeLink = document.querySelector(`#nv .nlink[data-p="${pageId}"]`);
    const activeSection = document.getElementById(pageId);

    if (activeLink) activeLink.classList.add('on');
    if (activeSection) activeSection.classList.add('on');

    // Header Title Update karein
    if (pageId === 'dash') pageTitle.innerHTML = 'Dashboard <small>संगठन का पूरा नियंत्रण यहाँ से</small>';
    if (pageId === 'leads') pageTitle.innerHTML = 'WhatsApp Leads <small>मरीजों के संदेशों की सूची</small>';
    if (pageId === 'cond') {
        pageTitle.innerHTML = 'बीमारियाँ प्रबंधन <small>वेबसाइट की बीमारियों की सूची नियंत्रित करें</small>';
        fetchConditions(); // Bimariya page par aate hi latest data fetch karein
    }
}

// Global scope me expose kiya taaki Quick Actions wale inline click bhi kaam karein
window.go = go;

// ===== 4. FETCH AND DISPLAY CONDITIONS (READ) =====
async function fetchConditions() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/products?order=id.asc`, {
            method: 'GET',
            headers: supabaseHeaders
        });

        if (!response.ok) throw new Error("Data fetch karne me dikkat aayi");
        const data = await response.json();

        // Dashboard Stat Badge ko Real-time Update karein
        if (totalConditionsBadge) totalConditionsBadge.innerText = data.length;

        // Table Header ko chhodkar purani list saaf karein
        const headerRow = conditionsTableBody.querySelector('tr');
        conditionsTableBody.innerHTML = '';
        if (headerRow) conditionsTableBody.appendChild(headerRow);

        if (data.length === 0) {
            conditionsTableBody.innerHTML += `<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--ink-soft);">कोई बीमारी नहीं मिली। कृपया 'नई बीमारी जोड़ें' पर क्लिक करें।</td></tr>`;
            return;
        }

        // Row Generation
        data.forEach(item => {
            const tr = document.createElement('tr');

            // Category UI formatting
            let displayTag = item.category;
            if(item.category === 'gupt rog') displayTag = 'गुप्त रोग';
            if(item.category === 'jodo ke dard') displayTag = 'हड्डी व जोड़';
            if(item.category === 'dad khaj khujli') displayTag = 'त्वचा रोग';
            if(item.category === 'kil muhase') displayTag = 'सौंदर्य / त्वचा';
            if(item.category === 'bawasir') displayTag = 'पाचन / उदर';
            if(item.category === 'sugar') displayTag = 'चयापचय';

            // Video check icon
            const videoIcon = item.video_url 
                ? `<i class="fas fa-circle-check" style="color:var(--green)"></i>`
                : `<i class="fas fa-circle-xmark" style="color:var(--maroon)"></i>`;

            // Status Badge text
            const statusBadge = item.status === 'show'
                ? `<span class="badge b-on">Live</span>`
                : `<span class="badge b-off">Draft</span>`;

            tr.innerHTML = `
                <td>${item.title}</td>
                <td><small>${displayTag}</small></td>
                <td>₹${new Intl.NumberFormat('en-IN').format(item.price)}/माह</td>
                <td style="text-align:center">${videoIcon}</td>
                <td>${statusBadge}</td>
                <td class="tools">
                    <button class="icobtn edit-btn"><i class="fas fa-pen"></i></button>
                    <button class="icobtn delete-btn" style="color:var(--maroon)"><i class="fas fa-trash"></i></button>
                </td>
            `;

            // Event Listeners for Actions
            tr.querySelector('.edit-btn').addEventListener('click', () => openEditModal(item));
            tr.querySelector('.delete-btn').addEventListener('click', () => deleteCondition(item.id));

            conditionsTableBody.appendChild(tr);
        });

    } catch (error) {
        console.error(error);
        showToast("डेटा लोड करने में विफल!", "error");
    }
}

// ===== 5. SAVE OR UPDATE DATA (CREATE / UPDATE) =====
async function saveM() {
    const title = inputName.value.trim();
    let category = selectCategory.value.trim(); // DB match: 'gupt rog', 'jodo ke dard', etc.
    const price = parseFloat(inputPrice.value.replace(/[^0-9.]/g, '')) || 0;
    const description = txtDescription.value.trim();
    const video_url = inputVideo.value.trim() || null;
    const status = chkLive.checked ? 'show' : 'hide';

    if (!title || !category) {
        showToast("कृपया नाम और केटेगरी जरूर भरें!", "error");
        return;
    }

    // Input text validation to match DB Custom Enums
    if (category.includes("गुप्त") || category.includes("gupt")) category = "gupt rog";
    else if (category.includes("जोड़") || category.includes("हड्डी") || category.includes("jodo")) category = "jodo ke dard";
    else if (category.includes("दाद") || category.includes("खुजली") || category.includes("dad")) category = "dad khaj khujli";
    else if (category.includes("कील") || category.includes("मुहासे") || category.includes("kil")) category = "kil muhase";
    else if (category.includes("बवासीर") || category.includes("bawasir")) category = "bawasir";
    else if (category.includes("शुगर") || category.includes("मधुमेह") || category.includes("sugar")) category = "sugar";
    else {
        showToast("गलत केटेगरी! कृपया 6 मुख्य श्रेणियों में से चुनें।", "error");
        return;
    }

    const payload = { title, category, price, description, video_url, status };

    try {
        let response;
        if (currentEditingId) {
            // Update Existing Record
            response = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${currentEditingId}`, {
                method: 'PATCH',
                headers: supabaseHeaders,
                body: JSON.stringify(payload)
            });
        } else {
            // Insert New Record
            response = await fetch(`${SUPABASE_URL}/rest/v1/products`, {
                method: 'POST',
                headers: supabaseHeaders,
                body: JSON.stringify(payload)
            });
        }

        if (!response.ok) throw new Error("डेटा सेव नहीं हो सका");

        showToast(currentEditingId ? "बदलाव सुरक्षित किए गए!" : "नई बीमारी जोड़ी गई!");
        closeM();
        fetchConditions(); // List reload karein

    } catch (error) {
        console.error(error);
        showToast("डेटाबेस कनेक्शन एरर!", "error");
    }
}
window.saveM = saveM;

// ===== 6. DELETE DATA (DELETE) =====
async function deleteCondition(id) {
    if (!confirm("क्या आप वाकई इस बीमारी को डेटाबेस से हटाना चाहते हैं?")) return;

    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${id}`, {
            method: 'DELETE',
            headers: supabaseHeaders
        });

        if (!response.ok) throw new Error("Delete failed");

        showToast("बीमारी सफलतापुर्वक हटा दी गई!");
        fetchConditions(); // Reload list

    } catch (error) {
        console.error(error);
        showToast("हटाने में विफलता आई!", "error");
    }
}

// ===== 7. MODAL UTILITIES (OPEN/CLOSE/EDIT-PREFILL) =====
function openM() {
    currentEditingId = null;
    modalTitle.innerHTML = 'नई बीमारी जोड़ें <button class="icobtn" onclick="closeM()"><i class="fas fa-xmark"></i></button>';
    
    // Clear inputs
    inputName.value = '';
    selectCategory.value = '';
    inputPrice.value = '';
    txtDescription.value = '';
    inputVideo.value = '';
    chkLive.checked = true;

    modal.classList.add('on');
}
window.openM = openM;

function openEditModal(item) {
    currentEditingId = item.id;
    modalTitle.innerHTML = 'बीमारी का डेटा बदलें <button class="icobtn" onclick="closeM()"><i class="fas fa-xmark"></i></button>';

    // Prefill form values with DB content
    inputName.value = item.title;
    selectCategory.value = item.category;
    inputPrice.value = item.price;
    txtDescription.value = item.description || '';
    inputVideo.value = item.video_url || '';
    chkLive.checked = (item.status === 'show');

    modal.classList.add('on');
}

function closeM() {
    modal.classList.remove('on');
}
window.closeM = closeM;

// ===== 8. TOAST NOTIFICATION UTILITIES =====
function showToast(message, type = "success") {
    const toast = document.getElementById('toast');
    const toastText = document.getElementById('tt');
    
    toastText.innerText = message;
    
    if (type === "error") {
        toast.style.background = "var(--maroon)";
        toast.querySelector('i').className = "fas fa-circle-xmark";
    } else {
        toast.style.background = "#2d4a3a";
        toast.querySelector('i').className = "fas fa-circle-check";
    }
    
    toast.classList.add('on');
    setTimeout(() => {
        toast.classList.remove('on');
    }, 3000);
}

// ===== 9. INTIAL RUN =====
document.addEventListener('DOMContentLoaded', () => {
    fetchConditions(); // Initial loading for the dashboard count & elements
});

//review//
// ==========================================================================
// MARIJ REVIEWS MANAGEMENT ENGINE (PASSED THROUGH UNIFIED PUBLIC ANON HEADERS)
// ==========================================================================
const R_SUPABASE_URL = "https://olmziguzyzkxrxtoqist.supabase.co";
const R_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9sbXppZ3V6eXpreHJ4dG9xaXN0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4ODI2NDIsImV4cCI6MjA5NzQ1ODY0Mn0.HS6vA4-nzCBCZyCl8ana3q_JpRzEojCVnBn8keR4BEA";

const reviewHeaders = {
    "apikey": R_ANON_KEY,
    "Authorization": `Bearer ${R_ANON_KEY}`,
    "Content-Type": "application/json",
    "Prefer": "return=representation"
};

// 1. Load All Reviews Inside Tab View
async function loadAllReviews() {
    const tbody = document.getElementById('reviews-body-list');
    if(!tbody) return;
    
    try {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:20px; color:#7f8c8d;"><i class="fas fa-spinner fa-spin"></i> डेटा लोड हो रहा है...</td></tr>`;
        
        const response = await fetch(`${R_SUPABASE_URL}/rest/v1/review?order=id.desc`, {
            method: 'GET',
            headers: reviewHeaders
        });
        
        if(!response.ok) throw new Error("Fetch Error");
        const reviews = await response.json();
        
        tbody.innerHTML = '';
        if(reviews.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:30px; color:#7f8c8d;">कोई रिव्यू उपलब्ध नहीं है।</td></tr>`;
            return;
        }

        reviews.forEach(rev => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = "1px solid #edf2f7";
            
            let starHTML = '<span class="stars">';
            for(let i=0; i<(rev.rating || 5); i++) { starHTML += '★'; }
            starHTML += '</span>';

            const statusClass = rev.status === 'show' ? 'b-show' : 'b-hide';
            const statusText = rev.status === 'show' ? 'Live (Show)' : 'Hidden (Hide)';

            tr.innerHTML = `
                <td style="padding:12px;"><strong>${rev.name || ''} ${rev.surname || ''}</strong></td>
                <td style="padding:12px;"><small>${rev.address || 'नॉट अवेलेबल'}</small></td>
                <td style="padding:12px;">${starHTML}</td>
                <td style="padding:12px; max-width:300px; white-space:normal;"><span style="font-size:0.88rem; color:#34495e;">${rev.description || ''}</span></td>
                <td style="padding:12px;"><span class="badge ${statusClass}">${statusText}</span></td>
                <td style="padding:12px;">
                    <div class="review-actions">
                        <button class="btn-action btn-show" onclick="updateReviewStatus(${rev.id}, 'show')" ${rev.status === 'show' ? 'disabled' : ''}><i class="fas fa-eye"></i> Show</button>
                        <button class="btn-action btn-hide" onclick="updateReviewStatus(${rev.id}, 'hide')" ${rev.status === 'hide' ? 'disabled' : ''}><i class="fas fa-eye-slash"></i> Hide</button>
                        <button class="btn-action btn-delete" onclick="deleteReviewItem(${rev.id})"><i class="fas fa-trash"></i> Del</button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error(err);
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--maroon); padding:20px; font-weight:bold;">रिव्यू लोड करने में समस्या आई! कृपया RLS चेक करें।</td></tr>`;
    }
}

// 2. Toggle Status Between Show / Hide
async function updateReviewStatus(id, newStatus) {
    try {
        const response = await fetch(`${R_SUPABASE_URL}/rest/v1/review?id=eq.${id}`, {
            method: 'PATCH',
            headers: reviewHeaders,
            body: JSON.stringify({ status: newStatus })
        });
        if(!response.ok) throw new Error("Update Error");
        
        // Custom Alert/Toast logic integration
        const tt = document.getElementById('tt');
        const toast = document.getElementById('toast');
        if(tt && toast) {
            tt.innerText = `रिव्यू स्टेटस: ${newStatus === 'show' ? 'Live' : 'Hidden'}`;
            toast.className = "show";
            setTimeout(() => { toast.className = toast.className.replace("show", ""); }, 3000);
        }
        loadAllReviews();
    } catch (err) {
        alert("स्टेटस अपडेट करने में समस्या आई!");
    }
}

// 3. Delete Review Permanently
async function deleteReviewItem(id) {
    if(!confirm("क्या आप वाकई इस मरीज का रिव्यू हमेशा के लिए हटाना चाहते हैं?")) return;
    try {
        const response = await fetch(`${R_SUPABASE_URL}/rest/v1/review?id=eq.${id}`, {
            method: 'DELETE',
            headers: reviewHeaders
        });
        if(!response.ok) throw new Error("Delete Error");
        loadAllReviews();
    } catch (err) {
        alert("डिलीट ऑपरेशन फेल हुआ!");
    }
}