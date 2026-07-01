// ===== 1. REAL SUPABASE CONNECTIONS =====
const SUPABASE_URL = "https://olmziguzyzkxrxtoqist.supabase.co"; // TODO: Apna real Supabase URL lagayein
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9sbXppZ3V6eXpreHJ4dG9xaXN0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4ODI2NDIsImV4cCI6MjA5NzQ1ODY0Mn0.HS6vA4-nzCBCZyCl8ana3q_JpRzEojCVnBn8keR4BEA";      // TODO: Apni real Anon Key dalein

const headers = {
    "apikey": SUPABASE_ANON_KEY,
    "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
    "Prefer": "return=representation"
};

// ===== 2. DOM TARGETING =====
const tableBody = document.querySelector("#products-table tbody");
const totalCountEl = document.getElementById("total-count");
const modalElement = document.getElementById("product-modal");

// Input Fields Tracking
const idInput = document.getElementById("product-id");
const titleInput = document.getElementById("p-title");
const categorySelect = document.getElementById("p-category");
const priceInput = document.getElementById("p-price");
const descTextarea = document.getElementById("p-desc");
const videoInput = document.getElementById("p-video");
const statusCheckbox = document.getElementById("p-status");

// ===== HELPER FUNCTION: YOUTUBE LINK CONVERTER =====
function getYouTubeEmbedUrl(url) {
    if (!url) return null;
    let videoId = '';
    
    if (url.includes("watch?v=")) {
        videoId = url.split("v=")[1]?.split("&")[0];
    } else if (url.includes("youtu.be/")) {
        videoId = url.split("youtu.be/")[1]?.split("?")[0];
    } else if (url.includes("embed/")) {
        return url;
    }
    
    return videoId ? `https://www.youtube.com/embed/${videoId}` : url;
}

// ===== 3. FETCH & DISPLAY PRODUCTS (READ ALL COLUMNS) =====
async function loadProducts() {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/products?order=id.asc`, {
            method: "GET",
            headers: headers
        });

        if (!response.ok) throw new Error("Data read query collapsed.");
        const products = await response.json();

        // Dashboard Counter update
        if (totalCountEl) totalCountEl.innerText = products.length;
        tableBody.innerHTML = "";

        if (products.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#7f8c8d;">डेटाबेस में कोई उत्पाद उपलब्ध नहीं है।</td></tr>`;
            return;
        }

        // Row Generation dynamically mapping columns
        products.forEach(item => {
            const tr = document.createElement("tr");

            // Safe conversions for Video link displays with Embed handling
            const cleanVideoUrl = getYouTubeEmbedUrl(item.video_url);
            const videoStatus = cleanVideoUrl 
                ? `<a href="${cleanVideoUrl}" target="_blank" style="color:#c8862d;"><i class="fab fa-youtube"></i> देखें</a>` 
                : `<span style="color:#7f8c8d;">No Link</span>`;

            // Status checks badge rendering
            const statusBadge = item.status === 'show' 
                ? `<span class="badge b-show">Live</span>` 
                : `<span class="badge b-hide">Draft</span>`;

            tr.innerHTML = `
                <td><strong>${item.title}</strong></td>
                <td><span style="background:#eef2f3; padding:4px 8px; border-radius:4px; font-size:0.8rem;">${item.category}</span></td>
                <td><strong>₹${new Intl.NumberFormat('en-IN').format(item.price)}</strong>/माह</td>
                <td><div style="max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${item.description || ''}">${item.description || '—'}</div></td>
                <td>${videoStatus}</td>
                <td>${statusBadge}</td>
                <td>
                    <button class="tools-btn edit" title="Edit"><i class="fas fa-edit"></i></button>
                    <button class="tools-btn delete" title="Delete"><i class="fas fa-trash-alt"></i></button>
                </td>
            `;

            // Operational Trigger Actions
            tr.querySelector(".edit").addEventListener("click", () => populateFormForEdit(item));
            tr.querySelector(".delete").addEventListener("click", () => deleteProductRecord(item.id));

            tableBody.appendChild(tr);
        });
    } catch (err) {
        console.error(err);
        showToast("डेटा लोड करने में समस्या आई!", true);
    }
}

// ===== 4. SAVE NEW OR UPDATE EXISTING RECORD (CREATE & UPDATE) =====
async function saveProduct() {
    const id = idInput.value;
    const title = titleInput.value.trim();
    const category = categorySelect.value;
    const price = parseFloat(priceInput.value) || 0;
    const description = descTextarea.value.trim();
    
    // YouTube link ko save karne se pehle securely embed version me transform karein
    const rawVideoUrl = videoInput.value.trim();
    const video_url = rawVideoUrl ? getYouTubeEmbedUrl(rawVideoUrl) : null;
    
    const status = statusCheckbox.checked ? "show" : "hide";

    // Validations
    if (!title || !category || !price) {
        showToast("कृपया नाम, केटेगरी और कीमत अनिवार्य रूप से भरें!", true);
        return;
    }

    const payload = { title, category, price, description, video_url, status };

    try {
        let response;
        if (id) {
            // Edit execution via primary id match
            response = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${id}`, {
                method: "PATCH",
                headers: headers,
                body: JSON.stringify(payload)
            });
        } else {
            // New Post execution
            response = await fetch(`${SUPABASE_URL}/rest/v1/products`, {
                method: "POST",
                headers: headers,
                body: JSON.stringify(payload)
            });
        }

        if (!response.ok) throw new Error("Data insertion query crashed.");

        showToast(id ? "बदलाव सफलतापुर्वक सुरक्षित किए गए!" : "नई बीमारी डेटाबेस में जोड़ दी गई!");
        closeModal();
        loadProducts(); // Refresh Table
    } catch (err) {
        console.error(err);
        showToast("डेटाबेस में डेटा सुरक्षित करने में विफलता!", true);
    }
}

// ===== 5. DELETE OPERATION (DELETE) =====
async function deleteProductRecord(id) {
    if (!confirm("क्या आप वाकई इस रिकॉर्ड को हमेशा के लिए डिलीट करना चाहते हैं?")) return;

    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${id}`, {
            method: "DELETE",
            headers: headers
        });

        if (!response.ok) throw new Error("Deletion execution collapsed.");
        
        showToast("बीमारी डेटाबेस से डिलीट कर दी गई है।");
        loadProducts(); // Table reload
    } catch (err) {
        console.error(err);
        showToast("रिकॉर्ड डिलीट करने में समस्या आई!", true);
    }
}

// ===== 6. UTILITY FUNCTIONS (MODALS & NOTIFICATIONS) =====
function openModal() {
    // Reset Form fields
    idInput.value = "";
    titleInput.value = "";
    categorySelect.value = "";
    priceInput.value = "";
    descTextarea.value = "";
    videoInput.value = "";
    statusCheckbox.checked = true;
    
    document.getElementById("modal-title").innerText = "नई बीमारी जोड़ें";
    modalElement.classList.add("active");
}

function populateFormForEdit(item) {
    idInput.value = item.id;
    titleInput.value = item.title;
    categorySelect.value = item.category;
    priceInput.value = item.price;
    descTextarea.value = item.description || "";
    videoInput.value = item.video_url || "";
    statusCheckbox.checked = (item.status === 'show');

    document.getElementById("modal-title").innerText = "बीमारी का डेटा बदलें (Edit Mode)";
    modalElement.classList.add("active");
}

function closeModal() {
    modalElement.classList.remove("active");
}

function showToast(msg, isError = false) {
    const toast = document.getElementById("toast");
    if (toast) {
        toast.innerText = msg;
        toast.style.background = isError ? "#c0392b" : "#2d4a3a";
        toast.style.display = "block";
        setTimeout(() => { toast.style.display = "none"; }, 3000);
    }
}

// Expose modal closures to window scope
window.openModal = openModal;
window.closeModal = closeModal;
window.saveProduct = saveProduct;

// Initial application load up
document.addEventListener("DOMContentLoaded", loadProducts);