// ======================================================
// 1. GLOBAL STATE MANAGEMENT & INITIALIZATION
// ======================================================
let excelData = "";
let globalScreeningResults = []; // Primary store for all processed resumes
let salaryPool = [];             // Cache for salary predictions
const file_buffer = new DataTransfer(); // Acts as a permanent "shopping cart" for files

document.addEventListener("DOMContentLoaded", () => {
    // Check initial theme state
    if (localStorage.getItem("theme") === "dark") {
        document.body.classList.add("dark-mode");
        document.getElementById("themeToggle").innerText = "☀️ Light Mode";
    }
    // Set default open tab
    const defaultTab = document.getElementById("defaultOpen");
    if(defaultTab) {
        defaultTab.click();
    }
});


// ======================================================
// 2. NAVIGATION, THEME & UI HANDLERS
// ======================================================

function toggleTheme() {
    const body = document.body;
    const themeBtn = document.getElementById("themeToggle");
    body.classList.toggle("dark-mode");

    const isDark = body.classList.contains("dark-mode");
    localStorage.setItem("theme", isDark ? "dark" : "light");
    themeBtn.innerText = isDark ? "☀️ Light Mode" : "🌙 Dark Mode";
}

function openTab(event, tab_name) {
    const tabcontent = document.getElementsByClassName("tabcontent");
    const tab_links = document.getElementsByClassName("tab_link");

    // Hide all tabs
    for (let content of tabcontent) content.style.display = "none";
    
    // Deactivate all links
    for (let link of tab_links) link.classList.remove("active");

    // Show current tab
    document.getElementById(tab_name).style.display = "block";
    event.currentTarget.classList.add("active");

    // Feature Handshake: Trigger data fetch/render on tab entry
    if (tab_name === 'clustering') runClustering();
    if (tab_name === 'salary') renderSalaryData();
    if (tab_name === "settings") loadDatabaseHistory();
}

function toggleMode() {
    const mode = document.getElementById("input_mode").value;
    const roleDiv = document.getElementById("role_div");
    const jdDiv = document.getElementById("jd_div");

    const isRoleMode = mode === "Use Job Role";
    roleDiv.classList.toggle("hidden", !isRoleMode);
    jdDiv.classList.toggle("hidden", isRoleMode);
}

// File Input Handler (Buffer System with Duplicate Check)
const resumeFilesInput = document.getElementById("resumeFiles");
if (resumeFilesInput) {
    resumeFilesInput.addEventListener("change", function(e) {
        let addedCount = 0;
        let duplicateCount = 0;

        for(let i = 0; i < e.target.files.length; i++) {
            const newFile = e.target.files[i];
            let isDuplicate = false;
            
            for(let j = 0; j < file_buffer.files.length; j++){
                if(file_buffer.files[j].name === newFile.name){
                    isDuplicate = true;
                    break;
                }   
            }
        
            if(!isDuplicate){
                file_buffer.items.add(newFile);
                addedCount++;
            } else {
                duplicateCount++; 
            }         
        }
        
        this.files = file_buffer.files;
        
        // Optional: 
        if (duplicateCount > 0) {
            window.alert(`Added ${addedCount} files. Skipped ${duplicateCount} duplicates.`);
        }
    });
}

function createProgressCell(value) {
    return `
        <td>
            <div class="progress-bar">
                <div class="progress-fill" style="width:${value}%;">
                    ${value}%
                </div>
            </div>
        </td>
    `;
}

function downloadExcel() {
    if (!excelData) return;
    const link = document.createElement("a");
    link.href = "data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64," + excelData;
    link.download = "Resume_Screening_Report.xlsx";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}


// ======================================================
// 3. FEATURE: AI SCREENER (MAIN ANALYSIS)
// ======================================================

async function runAnalysis() {
    // DOM Elements
    const placeholder = document.getElementById("screener_placeholder");
    const resultsTable = document.getElementById("resultsTable");
    const loading = document.getElementById("loading");
    const downloadBtn = document.getElementById("downloadBtn");
    const submit_btn = document.getElementById("submit_btn");

    // 1. UI RESET
    if (placeholder) {
        placeholder.classList.add("hidden");
        placeholder.style.display = "none";
    }
    resultsTable.classList.add("hidden");
    downloadBtn.classList.add("hidden");

    // SHOW SPINNER & LOCK BUTTON
    if (loading) {
        loading.classList.remove("hidden");
        loading.style.display = "block";
    }
    if (submit_btn) {
        submit_btn.disabled = true;
        submit_btn.innerText = "⏳ Processing...";
    }

    // 2. Validation
    const cutoffInput = document.getElementById("cutoff_score");
    const cutoffScore = Number(cutoffInput.value);
    
    if (!Number.isInteger(cutoffScore) || cutoffScore < 40 || cutoffScore > 90) {
        resetScreenerUI("Cutoff score must be an integer between 40 and 90.");
        return;
    }

    const files = document.getElementById("resumeFiles").files;
    if (files.length === 0) {
        resetScreenerUI("Please upload at least one resume.");
        return;
    }

    // 3. Prepare Payload
    const formData = new FormData();
    for (let file of files) formData.append("files", file);
    formData.append("input_mode", document.getElementById("input_mode").value);
    formData.append("jd_textbox", document.getElementById("jd_text").value);
    formData.append("role", document.getElementById("role").value);
    formData.append("experience_level", document.getElementById("experience_level").value);
    formData.append("cutoff_score", cutoffScore);
    formData.append("report_scope", document.getElementById("report_scope").value);
    formData.append("hiring_strategy", document.getElementById("hiring_strategy").value);

    // 4. API Request
    try {
        const response = await fetch("https://huggingface.co/spaces/altamash007/ai_resume_screener_backend/analyze", {
            method: "POST",
            body: formData
        });

        if (!response.ok) throw new Error("Server error");

        const data = await response.json();
        globalScreeningResults = data.results;

        renderResults(data);
        resultsTable.classList.remove("hidden");

    } catch (error) {
        alert("Failed to connect to backend server.");
        if (placeholder) {
            placeholder.classList.remove("hidden");
            placeholder.style.display = "flex";
        }
    } finally {
        // HIDE SPINNER & UNLOCK BUTTON
        if (loading) {
            loading.classList.add("hidden");
            loading.style.display = "none";
        }
        if (submit_btn) {
            submit_btn.disabled = false;
            submit_btn.innerText = "🚀 Run Screening";
        }
    }
}

function resetScreenerUI(alertMsg) {
    const loading = document.getElementById("loading");
    const submit_btn = document.getElementById("submit_btn");
    const placeholder = document.getElementById("screener_placeholder");

    if(loading) loading.style.display = "none";
    if (submit_btn) {
        submit_btn.disabled = false;
        submit_btn.innerText = "🚀 Run Screening";
    }
    if(placeholder) placeholder.style.display = "flex";
    if(alertMsg) alert(alertMsg);
}

function renderResults(data) {
    const tbody = document.getElementById("tableBody");
    tbody.innerHTML = "";

    const placeholders = document.querySelectorAll(".empty-state");
    placeholders.forEach(p => {
        p.classList.add("hidden");
        p.style.display = "none";
    });

    data.results.forEach((row, index) => {
        const tr = document.createElement("tr");
        let authColor = "#10b981";
        let authWeight = "normal";

        if (row.Authenticity.includes("AI Generated") || row.Authenticity.includes("Invalid Document")){
            authColor = "#ef4444";
            authWeight = "bold";
        }
        else if(row.Authenticity.includes("Mixed Content")|| row.Authenticity.includes("High Risk")){
            authColor = "#f59e0b";
            authWeight = "bold";
        }

        tr.innerHTML = `
            <td><strong>${index + 1}</strong></td>
            <td><strong>${row.Resume}</strong></td>
            <td style=font-weight:bold>${row.Decision}</td>
            <td style="color: ${authColor}; font-weight: ${authWeight};">${row.Authenticity}</td>
            ${createProgressCell(row["Final Score"])}
            ${createProgressCell(row["skill_score"])}
            <td>${row.experience_years}</td>
            ${createProgressCell(row["jd_sim"])}
            ${createProgressCell(row["cert_score"])}
            <td style="font-size:0.85rem; color:green;">${row.Matched}</td>
            <td style="font-size:0.85rem; color:red;">${row.Missed}</td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById("resultsTable").classList.remove("hidden");
    if (data.excel_base64) {
        excelData = data.excel_base64;
        document.getElementById("downloadBtn").classList.remove("hidden");
    }
}

function clearScreener() {
    if(confirm("Clear main screening results?")) {
        document.getElementById("tableBody").innerHTML = "";
        document.getElementById("resultsTable").classList.add("hidden");
        globalScreeningResults = [];
        excelData = "";
        file_buffer.items.clear(); // Clear the file buffer!
        document.getElementById("resumeFiles").value = "";
    }
}


// ======================================================
// 4. FEATURE: COMPARISON (HEAD-TO-HEAD)
// ======================================================

async function runComparison() {
    const placeholder = document.getElementById("comp_placeholder");
    const resultsArea = document.getElementById("comp_results_area");
    const comp_loading = document.getElementById("comp_loading");
    const comp_submit_btn = document.getElementById("comp_submit_btn");

    // UI RESET
    if (placeholder) {
        placeholder.classList.add("hidden");
        placeholder.style.display = "none";
    }
    resultsArea.classList.add("hidden");

    // SHOW SPINNER & LOCK BUTTON
    if (comp_loading) {
        comp_loading.classList.remove("hidden");
        comp_loading.style.display = "block";
    }
    if (comp_submit_btn) {
        comp_submit_btn.disabled = true;
        comp_submit_btn.innerText = "⏳ Comparing...";
    }

    const fileA = document.getElementById("fileA").files[0];
    const fileB = document.getElementById("fileB").files[0];

    if (!fileA || !fileB) {
        if (comp_loading) {
            comp_loading.classList.add("hidden");
            comp_loading.style.display = "none";
        }
        if (comp_submit_btn) {
            comp_submit_btn.disabled = false;
            comp_submit_btn.innerText = "⚖️ Compare Resumes";
        }
        if (placeholder) {
            placeholder.classList.remove("hidden");
            placeholder.style.display = "flex";
        }
        
        window.alert("Please upload BOTH resumes to compare.");
        return; 
    }

    if (fileA.name === fileB.name) {
        if (comp_loading) {
            comp_loading.classList.add("hidden");
            comp_loading.style.display = "none";
        }
        if (comp_submit_btn) {
            comp_submit_btn.disabled = false;
            comp_submit_btn.innerText = "⚖️ Compare Resumes";
        }
    
        window.alert("⚠️ Please select two different candidates to compare.");
        return; 
    }

    const formData = new FormData();
    formData.append("file_a", fileA);
    formData.append("file_b", fileB);
    formData.append("role", document.getElementById("comp_role").value);
    formData.append("chart_type", document.getElementById("chart_type").value);
    formData.append("input_mode", "Use Job Role");

   try {
        const response = await fetch("https://altamash007/ai_resume_screener_backend.hf.space/comparison", {
            method: "POST",
            body: formData
        });
        
        if (!response.ok) {
            const error_data = await response.json();
            window.alert("❌ Comparison Failed: " + error_data.detail);
            return; 
        }
        
        const data = await response.json();
        renderComparison(data);
        resultsArea.classList.remove("hidden");
        
    } catch (error) {
        console.error(error);
        alert("Error connecting to backend.");
        if (placeholder) {
            placeholder.classList.remove("hidden");
            placeholder.style.display = "flex";
        }
    } finally {
        if (comp_loading) {
            comp_loading.classList.add("hidden");
            comp_loading.style.display = "none";
        }
        if (comp_submit_btn) {
            comp_submit_btn.disabled = false;
            comp_submit_btn.innerText = "⚖️ Compare Resumes";
        }
    }
}

function renderComparison(data) {
    document.getElementById("comp_chart_img").src = "data:image/png;base64," + data.chart_base64;
    document.getElementById("th_name_a").innerText = data.resume_a;
    document.getElementById("th_name_b").innerText = data.resume_b;

    const tbody = document.getElementById("comp_table_body");
    tbody.innerHTML = "";

    const metrics = ["Skills Match", "Experience Score", "JD Similarity", "Formatting", "Certifications"];

    metrics.forEach((metric, i) => {
        const scoreA = data.scores_a[i] ?? 0;
        const scoreB = data.scores_b[i] ?? 0;

        const styleA = scoreA >= scoreB ? "color: #10b981; font-weight: bold;" : "";
        const styleB = scoreB > scoreA ? "color: #10b981; font-weight: bold;" : "";

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${metric}</td>
            <td style="${styleA}">${scoreA.toFixed(1)}%</td>
            <td style="${styleB}">${scoreB.toFixed(1)}%</td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById("comp_results_area").classList.remove("hidden");
}

function ClearCompare() {
    if(confirm("Clear comparison results?")) {
        document.getElementById("comp_table_body").innerHTML = "";
        document.getElementById("comp_results_area").classList.add("hidden");
        document.getElementById("comp_placeholder").classList.remove("hidden");

        document.getElementById("fileA").value = "";
        document.getElementById("fileB").value = "";
    }
}


// ======================================================
// 5. FEATURE: CLUSTERING (UNSUPERVISED ML)
// ======================================================

async function runClustering() {
    const img = document.getElementById("cluster_chart_img");
    const placeholder = document.getElementById("cluster_placeholder");

    if (globalScreeningResults.length < 3) {
        img.style.display = "none";
        placeholder.style.display = "block";
        placeholder.innerHTML = `<p style="padding:40px; border:2px dashed #444;">⚠️ Need at least 3 candidates to generate ML grouping.</p>`;
        return;
    }

    placeholder.innerHTML = "🤖 AI is mathematically grouping candidates...";
    placeholder.style.display = "block";
    img.style.display = "none";

    try {
        const response = await fetch("https://altamash007/ai_resume_screener_backend.hf.space/get_clusters", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(globalScreeningResults)
        });

        const data = await response.json();
        if (data.cluster_chart) {
            img.src = `data:image/png;base64,${data.cluster_chart}`;
            img.style.display = "block";
            placeholder.style.display = "none";
        }
    } catch (err) {
        placeholder.innerHTML = "❌ Error connecting to AI engine.";
    }
}

function clearClustering() {
    if(confirm("Clear the Cluster results?")){
        document.getElementById("cluster_chart_img").style.display = "none";
        const placeholder = document.getElementById("cluster_placeholder");
        placeholder.style.display = "block";
        placeholder.innerHTML = "<h3>Map Cleared</h3>";
    }
}


// ======================================================
// 6. FEATURE: SALARY DASHBOARD (PREDICTIVE ML)
// ======================================================

async function renderSalaryData() {
    const container = document.getElementById("candidateCheckboxContainer");
    const budgetRange = document.getElementById("budgetRange");
    const budgetText = document.getElementById("budgetText");

    const selectedCandidates = globalScreeningResults.filter(c => c.Decision.includes("Selected"));

    if (selectedCandidates.length === 0) {
        container.innerHTML = '<p class="placeholder-text">No selected candidates to budget.</p>';
        budgetRange.innerText = "₹0 - ₹0";
        budgetText.innerText = "Total Estimated Budget for 0 Candidates";
        return;
    }

    container.innerHTML = "<p>🤖 Calculating market values...</p>";

    try {
        const response = await fetch("https://altamash007/ai_resume_screener_backend.hf.space/salary", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(selectedCandidates)
        });

        const data = await response.json();
        if (data.status === "success") {
            salaryPool = data.salary_data;
            renderSalaryCheckboxes();
            calculateTotalBudget();
        }
    } catch (err) {
        container.innerHTML = "<p style='color:red;'>❌ Error connecting to Salary Engine.</p>";
    }
}

function renderSalaryCheckboxes() {
    const container = document.getElementById("candidateCheckboxContainer");
    container.innerHTML = salaryPool.map(candidate => `
        <div class="candidate-pill">
            <input type="checkbox" checked class="budget-check" 
                   value="${candidate.Resume}" onchange="calculateTotalBudget()">
            <label>${candidate.Resume}</label>
        </div>
    `).join('');
}

function calculateTotalBudget() {
    const checks = document.querySelectorAll(".budget-check:checked");
    const rangeDisplay = document.getElementById("budgetRange");
    const textDisplay = document.getElementById("budgetText");

    let totalMin = 0;
    let totalMax = 0;

    checks.forEach(check => {
        const candidate = salaryPool.find(c => c.Resume === check.value);
        if (candidate) {
            const numericValue = parseInt(candidate.predicted_salary.replace(/[^\d]/g, ''));
            totalMin += numericValue * 0.9;
            totalMax += numericValue * 1.1;
        }
    });

    textDisplay.innerText = `Total Estimated Budget for ${checks.length} Candidates`;
    rangeDisplay.innerText = `₹${Math.round(totalMin).toLocaleString()} - ₹${Math.round(totalMax).toLocaleString()}`;
}

function toggleAllCheckboxes(state) {
    document.querySelectorAll(".budget-check").forEach(c => c.checked = state);
    calculateTotalBudget();
}

function clearSalaryDashboard() {
    if(confirm("Clear Budget Dashboard?")){
        salaryPool = [];
        document.getElementById("candidateCheckboxContainer").innerHTML = '<p class="placeholder-text">Dashboard Cleared.</p>';
        document.getElementById("budgetRange").innerText = "₹0 - ₹0";
        document.getElementById("budgetText").innerText = "Total Estimated Budget for 0 Candidates";
    }
}


// ======================================================
// 7. FEATURE: DATABASE HISTORY & SETTINGS
// ======================================================

async function loadDatabaseHistory() {
    const tableBody = document.getElementById("dbTableBody");
    const recordCountElement = document.getElementById("recordCount");
    let lastTimeFull = "";

    try {
        const response = await fetch("https://altamash007/ai_resume_screener_backend.hf.space/history");
        const data = await response.json();

        if (recordCountElement) {
            const count = (data.results && data.results.length) ? data.results.length : 0;
            recordCountElement.innerText = `${count} Records Found`;
        }

        if (data.results && data.results.length > 0) {
            tableBody.innerHTML = "";

            data.results.forEach(row => {
                const tr = document.createElement("tr");
                const dateObj = new Date(row.timestamp);
                
                const timeWithSeconds = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                const displayTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });

                if (lastTimeFull !== "" && timeWithSeconds !== lastTimeFull) {
                    tr.classList.add("batch-separator");
                }
                lastTimeFull = timeWithSeconds;

                tr.innerHTML = `
                    <td>${row.id}</td>
                    <td><strong>${row.resume_name}</strong></td>
                    <td>${row.decision}</td>
                    <td>${row.final_score}%</td>
                    <td>${dateObj.toLocaleDateString('en-GB')}</td>
                    <td style="color: #94a3b8;">${displayTime}</td>
                `;
                tableBody.appendChild(tr);
            });
        } else {
            tableBody.innerHTML = "<tr><td colspan='6' style='text-align:center;'>No history found.</td></tr>";
        }
    } catch (error) {
        console.error("Database Error:", error);
    }
}

function filterDatabaseRecords() {
    const input = document.getElementById("dbSearchInput");
    const filter = input.value.toLowerCase();
    const tableBody = document.getElementById("dbTableBody");
    const rows = tableBody.getElementsByTagName("tr");

    for(let i = 0; i < rows.length; i++) {
        const nameColumn = rows[i].getElementsByTagName("td")[1];
        if(nameColumn) {
            const txtValue = nameColumn.textContent || nameColumn.innerText;
            if(txtValue.toLowerCase().indexOf(filter) > -1) {
                rows[i].style.display = "";
            } else {
                rows[i].style.display = "none";
            }
        }
    }
}

async function clearDatabase() {
    if(!confirm("Are you sure you want to permanently delete all saved records?")) return;
    
    try {
        const response = await fetch("https://altamash007/ai_resume_screener_backend.hf.space/clear_history", { method: "DELETE" });

        if(response.ok) {
            alert("Database has been deleted");
            location.reload();
        }
    } catch (error) {
        window.alert("Failed to clear database!");
    }
}

// Global Filtering Handlers
function apply_filter() {
    const filter_val = document.getElementById("filter").value.toLowerCase();
    const rows = document.querySelectorAll("#tableBody tr");

    rows.forEach(row => {
        if (row.cells && row.cells.length > 2) { 
            const decision_text = row.cells[2].innerText.toLowerCase();
            if(filter_val === "all" || decision_text.includes(filter_val)) {
                row.style.display = "";
            } else {
                row.style.display = "none";
            }
        }
    });
}
function apply_filter_setting() {
    const filter_val_setting = document.getElementById("filter_setting").value.toLowerCase();
    const rows = document.querySelectorAll("#dbTableBody tr");

    rows.forEach(row => { 
        if(row.cells && row.cells.length>2){
        const decision_text_setting = row.cells[2].innerText.toLowerCase();
        if(filter_val_setting === "all" || decision_text_setting.includes(filter_val_setting)) {
            row.style.display = "";
        } else {
            row.style.display = "none";
        }}
    });
}
