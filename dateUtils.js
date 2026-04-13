const readline = require('readline');

// ── Parse CSV date string DD/MM/YYYY → JS Date ───────────────────────────────
function parseCSVDate(dateStr) {
    if (!dateStr) return null;
    const parts = dateStr.trim().split('/');
    if (parts.length !== 3) return null;
    return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
}

// ── Format JS Date → DD/MM/YYYY ──────────────────────────────────────────────
function formatDate(date) {
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
}

// ── Ask user to input a date via terminal ─────────────────────────────────────
function askDate() {
    return new Promise((resolve) => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        console.log('');
        console.log('📅  Enter a date to analyze (CSV data range: 2016 - 2019)');
        console.log('     Format: DD/MM/YYYY  (e.g. 15/03/2018)');
        console.log('');

        rl.question('     Enter date: ', (answer) => {
            rl.close();
            const trimmed = answer.trim();

            const dateRegex = /^\d{2}\/\d{2}\/\d{4}$/;
            if (!dateRegex.test(trimmed)) {
                console.log('\n❌ Invalid format. Please use DD/MM/YYYY (e.g. 15/03/2018)\n');
                resolve(null);
                return;
            }

            const parsed = parseCSVDate(trimmed);
            if (!parsed || isNaN(parsed.getTime())) {
                console.log('\n❌ Invalid date. Please try again.\n');
                resolve(null);
                return;
            }

            resolve(parsed);
        });
    });
}

// ── Ask user if they want to analyze another week ─────────────────────────────
function askRepeat() {
    return new Promise((resolve) => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });
        rl.question('🔄  Analyze another week? (y/n): ', (answer) => {
            rl.close();
            resolve(answer.trim().toLowerCase() === 'y');
        });
    });
}

module.exports = { parseCSVDate, formatDate, askDate, askRepeat };
