/* =====================================================
   FEMALE CYCLE PRO — app.js
   Versão corrigida e compatível com o index.html v2
   Todos os dados ficam guardados localmente no navegador.
===================================================== */

"use strict";

const STORAGE_KEY = "female-cycle-pro-v2";

const DEFAULT_DATA = {
    name: "",
    lastPeriod: "",
    cycleLength: 28,
    periodLength: 5,
    cycles: [],
    symptoms: [],
    mood: ""
};

const today = new Date();
today.setHours(0, 0, 0, 0);

let data = loadData();
let calendarDate = new Date(today.getFullYear(), today.getMonth(), 1);
let selectedSymptoms = [];
let toastTimer = null;

/* -------------------- STORAGE -------------------- */

function cloneDefaultData() {
    return {
        ...DEFAULT_DATA,
        cycles: [],
        symptoms: []
    };
}

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return cloneDefaultData();

        const parsed = JSON.parse(saved);
        if (!parsed || typeof parsed !== "object") return cloneDefaultData();

        return {
            ...cloneDefaultData(),
            ...parsed,
            cycles: Array.isArray(parsed.cycles) ? parsed.cycles : [],
            symptoms: Array.isArray(parsed.symptoms) ? parsed.symptoms : []
        };
    } catch (error) {
        console.error("Erro ao carregar dados:", error);
        return cloneDefaultData();
    }
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return true;
    } catch (error) {
        console.error("Erro ao guardar dados:", error);
        showToast("Não foi possível guardar. Verifica o espaço do navegador.");
        return false;
    }
}

/* -------------------- GENERAL HELPERS -------------------- */

function byId(id) {
    return document.getElementById(id);
}

function showToast(message) {
    const toast = byId("toast");
    if (!toast) {
        alert(message);
        return;
    }

    toast.textContent = message;
    toast.classList.add("show");

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
}

function parseDate(value) {
    if (!value || typeof value !== "string") return null;

    const parts = value.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;

    const [year, month, day] = parts;
    const date = new Date(year, month - 1, day);
    date.setHours(0, 0, 0, 0);

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) return null;

    return date;
}

function dateToString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function addDays(date, amount) {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    result.setHours(0, 0, 0, 0);
    return result;
}

function daysBetween(start, end) {
    return Math.round((end - start) / 86400000);
}

function formatDate(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "--";
    return date.toLocaleDateString("pt-PT", {
        day: "2-digit",
        month: "short"
    });
}

/* -------------------- CYCLE CALCULATIONS -------------------- */

function getCycleHistory() {
    const allDates = [
        ...(Array.isArray(data.cycles) ? data.cycles : []),
        ...(data.lastPeriod ? [data.lastPeriod] : [])
    ];

    return [...new Set(allDates)]
        .filter(value => {
            const date = parseDate(value);
            return date && date <= today;
        })
        .sort();
}

function getAverageCycle() {
    const history = getCycleHistory();

    if (history.length < 2) {
        return Number(data.cycleLength) || 28;
    }

    const intervals = [];

    for (let i = 1; i < history.length; i++) {
        const gap = daysBetween(parseDate(history[i - 1]), parseDate(history[i]));
        if (gap >= 15 && gap <= 60) intervals.push(gap);
    }

    if (!intervals.length) return Number(data.cycleLength) || 28;

    return Math.round(intervals.reduce((sum, value) => sum + value, 0) / intervals.length);
}

function getCycleVariation() {
    const history = getCycleHistory();
    const intervals = [];

    for (let i = 1; i < history.length; i++) {
        const gap = daysBetween(parseDate(history[i - 1]), parseDate(history[i]));
        if (gap >= 15 && gap <= 60) intervals.push(gap);
    }

    if (intervals.length < 2) return null;
    return Math.max(...intervals) - Math.min(...intervals);
}

function getPrediction() {
    const history = getCycleHistory();
    if (!history.length) return null;

    const average = getAverageCycle();
    const lastStart = parseDate(history[history.length - 1]);
    const elapsed = Math.max(0, daysBetween(lastStart, today));
    const cyclesPassed = Math.floor(elapsed / average);
    const currentStart = addDays(lastStart, cyclesPassed * average);
    const nextPeriod = addDays(currentStart, average);
    const ovulation = addDays(nextPeriod, -14);

    return {
        currentStart,
        nextPeriod,
        ovulation,
        fertileStart: addDays(ovulation, -5),
        fertileEnd: addDays(ovulation, 1),
        cycleDay: daysBetween(currentStart, today) + 1,
        daysLeft: daysBetween(today, nextPeriod),
        average
    };
}

/* -------------------- NAVIGATION -------------------- */

function openSection(section) {
    const target = byId(section);
    if (!target) return;

    document.querySelectorAll(".page").forEach(page => page.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));

    target.classList.add("active");

    const navButton = document.querySelector(`.nav-item[data-section="${section}"]`);
    if (navButton) navButton.classList.add("active");

    const titles = {
        dashboard: "O teu espaço de bem-estar 🌸",
        calendar: "Calendário menstrual",
        symptoms: "Diário feminino",
        statistics: "As tuas estatísticas",
        profile: "O teu perfil"
    };

    const title = byId("pageTitle");
    if (title) title.textContent = titles[section] || "Female Cycle Pro";

    if (section === "dashboard") renderDashboard();
    if (section === "calendar") renderCalendar();
    if (section === "statistics") renderStatistics();
    if (section === "symptoms") renderHistory();
    if (section === "profile") fillProfile();

    window.scrollTo({ top: 0, behavior: "smooth" });
}

/* -------------------- DASHBOARD -------------------- */

function renderDashboard() {
    const prediction = getPrediction();
    const average = getAverageCycle();

    const dateElement = byId("todayDate");
    if (dateElement) {
        dateElement.textContent = today.toLocaleDateString("pt-PT", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    const avatar = document.querySelector(".avatar");
    if (avatar) avatar.textContent = data.name ? data.name.charAt(0).toUpperCase() : "F";

    if (byId("cycleLength")) byId("cycleLength").textContent = `${average} dias`;
    if (byId("periodLength")) byId("periodLength").textContent = `${data.periodLength} dias`;

    if (!prediction) {
        if (byId("cycleDay")) byId("cycleDay").textContent = "Olá!";
        if (byId("cycleMessage")) byId("cycleMessage").textContent = "Regista a tua última menstruação para começar.";
        if (byId("daysLeft")) byId("daysLeft").textContent = "--";
        if (byId("nextPeriod")) byId("nextPeriod").textContent = "--";
        if (byId("fertileDate")) byId("fertileDate").textContent = "--";
        return;
    }

    if (byId("cycleDay")) byId("cycleDay").textContent = `Dia ${prediction.cycleDay}`;
    if (byId("cycleMessage")) {
        byId("cycleMessage").textContent =
            `A próxima menstruação está estimada para ${formatDate(prediction.nextPeriod)}.`;
    }
    if (byId("daysLeft")) byId("daysLeft").textContent = prediction.daysLeft;
    if (byId("nextPeriod")) byId("nextPeriod").textContent = formatDate(prediction.nextPeriod);
    if (byId("fertileDate")) {
        byId("fertileDate").textContent =
            `${formatDate(prediction.fertileStart)} – ${formatDate(prediction.fertileEnd)}`;
    }
}

/* -------------------- CALENDAR -------------------- */

function changeMonth(amount) {
    calendarDate = new Date(
        calendarDate.getFullYear(),
        calendarDate.getMonth() + amount,
        1
    );
    renderCalendar();
}

function renderCalendar() {
    const grid = byId("calendarGrid");
    const monthTitle = byId("monthTitle");
    if (!grid || !monthTitle) return;

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const totalDays = new Date(year, month + 1, 0).getDate();
    const weekdays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

    monthTitle.textContent = firstDay.toLocaleDateString("pt-PT", {
        month: "long",
        year: "numeric"
    });

    grid.innerHTML = "";

    weekdays.forEach(day => {
        const cell = document.createElement("div");
        cell.className = "calendar-day weekday";
        cell.textContent = day;
        grid.appendChild(cell);
    });

    const offset = (firstDay.getDay() + 6) % 7;
    for (let i = 0; i < offset; i++) {
        grid.appendChild(document.createElement("div"));
    }

    const prediction = getPrediction();
    const periodLength = Number(data.periodLength) || 5;

    for (let day = 1; day <= totalDays; day++) {
        const current = new Date(year, month, day);
        current.setHours(0, 0, 0, 0);

        const cell = document.createElement("div");
        cell.className = "calendar-day";
        cell.textContent = day;

        if (current.getTime() === today.getTime()) cell.classList.add("today");

        if (prediction) {
            for (let offsetCycle = -2; offsetCycle <= 2; offsetCycle++) {
                const cycleStart = addDays(
                    prediction.currentStart,
                    offsetCycle * prediction.average
                );
                const cycleEnd = addDays(cycleStart, periodLength - 1);

                if (current >= cycleStart && current <= cycleEnd) {
                    cell.classList.add("period-day");
                }
            }

            if (current >= prediction.fertileStart && current <= prediction.fertileEnd) {
                cell.classList.add("fertile-day");
            }

            if (current.getTime() === prediction.ovulation.getTime()) {
                cell.classList.remove("fertile-day");
                cell.classList.add("ovulation-day");
            }
        }

        grid.appendChild(cell);
    }
}

/* -------------------- PERIOD REGISTRATION -------------------- */

function savePeriod() {
    const input = byId("lastPeriodInput");
    if (!input) return;

    const date = parseDate(input.value);
    if (!date || date > today) {
        showToast("Seleciona uma data válida, que não seja futura.");
        return;
    }

    const value = dateToString(date);
    const history = getCycleHistory();

    if (history.includes(value)) {
        showToast("Esta menstruação já está registada.");
        return;
    }

    data.cycles = [...new Set([...data.cycles, value])].sort();
    data.lastPeriod = value;

    if (!saveData()) return;

    renderAll();
    showToast("Menstruação registada! 🌸");
}

/* -------------------- PROFILE -------------------- */

function fillProfile() {
    if (byId("userName")) byId("userName").value = data.name || "";
    if (byId("cycleInput")) byId("cycleInput").value = data.cycleLength || 28;
    if (byId("periodInput")) byId("periodInput").value = data.periodLength || 5;
    if (byId("profilePeriod")) byId("profilePeriod").value = data.lastPeriod || "";
}

function saveProfile() {
    const name = byId("userName")?.value.trim() || "";
    const cycle = Number(byId("cycleInput")?.value);
    const period = Number(byId("periodInput")?.value);
    const lastPeriod = byId("profilePeriod")?.value || "";

    if (!Number.isInteger(cycle) || cycle < 15 || cycle > 60) {
        showToast("O ciclo deve estar entre 15 e 60 dias.");
        return;
    }

    if (!Number.isInteger(period) || period < 1 || period > 15) {
        showToast("A menstruação deve estar entre 1 e 15 dias.");
        return;
    }

    if (lastPeriod) {
        const date = parseDate(lastPeriod);
        if (!date || date > today) {
            showToast("A data da última menstruação é inválida.");
            return;
        }

        data.lastPeriod = lastPeriod;
        data.cycles = [...new Set([...data.cycles, lastPeriod])].sort();
    }

    data.name = name;
    data.cycleLength = cycle;
    data.periodLength = period;

    if (!saveData()) return;

    renderAll();
    showToast("Perfil atualizado! 💜");
}

/* -------------------- MOOD -------------------- */

function selectMood(mood, button) {
    document.querySelectorAll(".mood-options button").forEach(item => {
        item.classList.remove("selected");
    });

    if (button) button.classList.add("selected");

    data.mood = mood;
    saveData();
    showToast("Humor registado.");
}

/* -------------------- SYMPTOMS -------------------- */

function setupSymptomButtons() {
    document.querySelectorAll(".symptom-option").forEach(button => {
        button.addEventListener("click", () => {
            button.classList.toggle("selected");

            const value = button.dataset.value;
            if (!value) return;

            if (selectedSymptoms.includes(value)) {
                selectedSymptoms = selectedSymptoms.filter(item => item !== value);
            } else {
                selectedSymptoms.push(value);
            }
        });
    });
}

function saveSymptoms() {
    const notes = byId("symptomNotes")?.value.trim() || "";

    if (!selectedSymptoms.length && !notes && !data.mood) {
        showToast("Seleciona um sintoma, regista o humor ou escreve uma observação.");
        return;
    }

    data.symptoms.unshift({
        date: new Date().toISOString(),
        items: [...selectedSymptoms],
        notes,
        mood: data.mood || ""
    });

    data.symptoms = data.symptoms.slice(0, 200);
    data.mood = "";
    selectedSymptoms = [];

    if (!saveData()) return;

    document.querySelectorAll(".symptom-option").forEach(button => {
        button.classList.remove("selected");
    });
    document.querySelectorAll(".mood-options button").forEach(button => {
        button.classList.remove("selected");
    });

    if (byId("symptomNotes")) byId("symptomNotes").value = "";

    renderHistory();
    renderStatistics();
    showToast("Diário guardado! 💗");
}

function renderHistory() {
    const container = byId("symptomHistory");
    if (!container) return;

    container.innerHTML = "";

    if (!data.symptoms.length) {
        container.textContent = "Ainda não existem registos.";
        return;
    }

    data.symptoms.forEach(record => {
        const item = document.createElement("div");
        item.className = "history-item";

        const heading = document.createElement("strong");
        const date = new Date(record.date);
        heading.textContent = Number.isNaN(date.getTime())
            ? "Data não disponível"
            : date.toLocaleDateString("pt-PT");

        const details = document.createElement("div");
        details.textContent = [
            ...(Array.isArray(record.items) ? record.items : []),
            record.mood ? `Humor: ${record.mood}` : "",
            record.notes || ""
        ].filter(Boolean).join(" · ");

        item.append(heading, details);
        container.appendChild(item);
    });
}

/* -------------------- STATISTICS AND CHART -------------------- */

function renderStatistics() {
    const average = getAverageCycle();
    const variation = getCycleVariation();

    if (byId("statCycle")) byId("statCycle").textContent = `${average} dias`;
    if (byId("statPeriod")) byId("statPeriod").textContent = `${data.periodLength} dias`;
    if (byId("totalSymptoms")) byId("totalSymptoms").textContent = data.symptoms.length;

    const history = getCycleHistory();
    let report = "Regista pelo menos três datas de início menstrual para começares a observar padrões.";

    if (history.length >= 3) {
        report = variation !== null && variation > 9
            ? "Os ciclos registados apresentam variações. Se tiveres dúvidas ou preocupações, conversa com um profissional de saúde."
            : "Os ciclos registados apresentam uma variação relativamente pequena. Continua a acompanhar o teu corpo.";
    }

    let box = byId("cycleAnalysis");
    if (!box) {
        box = document.createElement("div");
        box.id = "cycleAnalysis";
        box.className = "analysis-box";

        const cards = document.querySelectorAll("#statistics .content-card");
        const infoCard = cards.length ? cards[cards.length - 1] : null;
        if (infoCard) infoCard.appendChild(box);
    }

    if (box) box.textContent = report;
    renderChart();
}

function renderChart() {
    const canvas = byId("cycleChart");
    if (!canvas || typeof canvas.getContext !== "function") return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const history = getCycleHistory();
    const values = [];

    for (let i = 1; i < history.length; i++) {
        const interval = daysBetween(parseDate(history[i - 1]), parseDate(history[i]));
        if (interval >= 15 && interval <= 60) values.push(interval);
    }

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    ctx.font = "13px Arial";
    ctx.fillStyle = "#96899c";

    if (!values.length) {
        ctx.fillText("Regista pelo menos duas menstruações.", 15, 40);
        return;
    }

    const max = Math.max(40, ...values);
    const min = Math.min(15, ...values);
    const padding = 35;
    const chartHeight = height - padding * 2;
    const range = Math.max(1, max - min);

    ctx.strokeStyle = "#f0e5ef";
    ctx.lineWidth = 1;

    for (let i = 0; i < 4; i++) {
        const y = padding + i * chartHeight / 3;
        ctx.beginPath();
        ctx.moveTo(padding, y);
        ctx.lineTo(width - padding, y);
        ctx.stroke();
    }

    const points = values.map((value, index) => ({
        x: values.length === 1
            ? width / 2
            : padding + index * (width - padding * 2) / (values.length - 1),
        y: height - padding - ((value - min) / range) * chartHeight
    }));

    ctx.beginPath();
    points.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
    });

    ctx.strokeStyle = "#d76ba8";
    ctx.lineWidth = 3;
    ctx.stroke();

    points.forEach((point, index) => {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#9a79dc";
        ctx.fill();

        ctx.fillStyle = "#75677e";
        ctx.fillText(`${values[index]}d`, point.x - 10, point.y - 12);
    });
}

/* -------------------- BACKUP / RESTORE -------------------- */

function exportBackup() {
    const backup = {
        application: "Female Cycle Pro",
        version: 2,
        exportDate: new Date().toISOString(),
        data
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "female-cycle-pro-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Backup exportado! Guarda o ficheiro num local privado.");
}

function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
        try {
            const backup = JSON.parse(reader.result);

            if (
                backup.application !== "Female Cycle Pro" ||
                !backup.data ||
                typeof backup.data !== "object" ||
                !Array.isArray(backup.data.cycles) ||
                !Array.isArray(backup.data.symptoms)
            ) {
                throw new Error("Formato de backup inválido.");
            }

            if (!window.confirm("Queres substituir os dados atuais pelo backup?")) return;

            data = {
                ...cloneDefaultData(),
                ...backup.data,
                cycles: backup.data.cycles,
                symptoms: backup.data.symptoms
            };

            if (!saveData()) return;

            selectedSymptoms = [];
            renderAll();
            showToast("Backup recuperado com sucesso!");
        } catch (error) {
            console.error("Erro ao importar backup:", error);
            showToast("Não foi possível recuperar este backup.");
        } finally {
            event.target.value = "";
        }
    };

    reader.onerror = () => {
        showToast("Erro ao ler o ficheiro selecionado.");
        event.target.value = "";
    };

    reader.readAsText(file);
}

/* -------------------- DELETE DATA -------------------- */

function deleteData() {
    if (!window.confirm("Apagar permanentemente todos os dados desta aplicação neste dispositivo?")) {
        return;
    }

    localStorage.removeItem(STORAGE_KEY);
    data = cloneDefaultData();
    selectedSymptoms = [];

    document.querySelectorAll(".symptom-option, .mood-options button").forEach(button => {
        button.classList.remove("selected");
    });

    if (byId("symptomNotes")) byId("symptomNotes").value = "";

    renderAll();
    showToast("Todos os teus dados foram apagados.");
}

/* -------------------- INITIALIZATION -------------------- */

function renderAll() {
    renderDashboard();
    renderCalendar();
    renderStatistics();
    renderHistory();
    fillProfile();
}

function initializeApp() {
    document.querySelectorAll(".nav-item").forEach(button => {
        button.addEventListener("click", () => openSection(button.dataset.section));
    });

    setupSymptomButtons();
    renderAll();

    if ("serviceWorker" in navigator && location.protocol !== "file:") {
        navigator.serviceWorker.register("./sw.js")
            .catch(error => console.error("Service Worker:", error));
    }
}

/* Torna as funções acessíveis aos onclick do HTML. */
Object.assign(window, {
    openSection,
    changeMonth,
    savePeriod,
    saveProfile,
    selectMood,
    saveSymptoms,
    exportBackup,
    importBackup,
    deleteData
});

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeApp);
} else {
    initializeApp();
}

function exportPDF() {
    if (!window.jspdf) {
        showToast("Não foi possível carregar o gerador de PDF.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    const prediction = getPrediction();

    let y = 20;

    // CABEÇALHO
    doc.setFillColor(215, 107, 168);
    doc.rect(0, 0, 210, 40, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.text("FEMALE CYCLE PRO", 20, 20);

    doc.setFontSize(11);
    doc.text("Relatório de acompanhamento feminino", 20, 30);

    y = 55;

    // PERFIL
    doc.setTextColor(50, 40, 55);
    doc.setFontSize(16);
    doc.text("Informações pessoais", 20, y);

    y += 12;
    doc.setFontSize(11);

    doc.text(`Nome: ${data.name || "Não informado"}`, 20, y);
    y += 8;

    doc.text(`Duração média do ciclo: ${getAverageCycle()} dias`, 20, y);
    y += 8;

    doc.text(`Duração da menstruação: ${data.periodLength} dias`, 20, y);
    y += 8;

    doc.text(
        `Última menstruação: ${data.lastPeriod || "Não registada"}`,
        20,
        y
    );

    // PREVISÕES
    y += 18;

    doc.setFontSize(16);
    doc.text("Previsões do ciclo", 20, y);

    y += 12;
    doc.setFontSize(11);

    if (prediction) {
        doc.text(
            `Próxima menstruação estimada: ${formatDate(prediction.nextPeriod)}`,
            20,
            y
        );

        y += 8;

        doc.text(
            `Janela fértil estimada: ${formatDate(prediction.fertileStart)} - ${formatDate(prediction.fertileEnd)}`,
            20,
            y
        );

        y += 8;

        doc.text(
            `Ovulação estimada: ${formatDate(prediction.ovulation)}`,
            20,
            y
        );
    } else {
        doc.text("Ainda não existem dados suficientes.", 20, y);
    }

    // HISTÓRICO
    y += 18;

    doc.setFontSize(16);
    doc.text("Histórico de sintomas e humor", 20, y);

    y += 12;
    doc.setFontSize(10);

    if (!data.symptoms.length) {
        doc.text("Nenhum registo disponível.", 20, y);
        y += 8;
    } else {
        data.symptoms.forEach(record => {
            const date = new Date(record.date);

            const dateText = Number.isNaN(date.getTime())
                ? "Data desconhecida"
                : date.toLocaleDateString("pt-PT");

            const details = [
                ...(record.items || []),
                record.mood ? `Humor: ${record.mood}` : "",
                record.notes || ""
            ].filter(Boolean).join(" | ");

            const lines = doc.splitTextToSize(
                `${dateText}: ${details || "Sem detalhes"}`,
                170
            );

            if (y + lines.length * 6 > 275) {
                doc.addPage();
                y = 20;
            }

            doc.text(lines, 20, y);
            y += lines.length * 6 + 4;
        });
    }

    // RODAPÉ
    doc.setFontSize(9);
    doc.setTextColor(130, 120, 135);

    doc.text(
        "Relatório gerado pelo Female Cycle Pro.",
        20,
        285
    );

    doc.save("Female-Cycle-Pro-Relatorio.pdf");

    showToast("Relatório PDF criado com sucesso!");
}