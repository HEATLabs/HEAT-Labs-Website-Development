/* game-tracker.js */
const TYPES = {
    'Release': { color: '#2ecc71', icon: 'fa-rocket' },
    'Update': { color: '#3498db', icon: 'fa-circle-up' },
    'Patch': { color: '#9b59b6', icon: 'fa-wrench' },
    'Hot-Fix': { color: '#e74c3c', icon: 'fa-fire' },
    'CBT': { color: '#f1c40f', icon: 'fa-flask' }
};
const DAY = 86400000;

class GameTracker {
    constructor() {
        this.dataUrl = 'https://cdn1.heatlabs.net/game_tracker.json';
        this.game = 'World of Tanks: HEAT';
        this.charts = [];
        this.status = document.getElementById('trackerStatus');
        this.container = document.getElementById('trackerBranches');
        this.init();
    }

    async init() {
        try {
            const response = await fetch(this.dataUrl, { cache: 'no-cache' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            this.process(await response.json());
        } catch (error) {
            console.error('Error loading game tracker data:', error);
            this.status.textContent = 'Could not load update data. Refresh the page to try again.';
            this.status.classList.add('error');
            return;
        }
        this.status.hidden = true;
        this.render();
        document.getElementById('typeSelect').addEventListener('change', e => this.renderRows(e.target.value));
        if (typeof Chart !== 'undefined') {
            this.renderCharts();
            new MutationObserver(() => this.renderCharts())
                .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        }
    }

    // Build dates are read as UTC
    parseDate(value) {
        const m = /^(\d{4})\.(\d\d)\.(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(value || '');
        return m ? Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]) : null;
    }

    // "3.91 GB" -> 3.91 (in GB)
    parseSize(value) {
        const m = /([\d.]+)\s*(KB|MB|GB|TB)/i.exec(value || '');
        if (!m) return 0;
        return Number(m[1]) * { KB: 1 / 1024 ** 2, MB: 1 / 1024, GB: 1, TB: 1024 }[m[2].toUpperCase()];
    }

    process(data) {
        const name = data.hashes[this.game] ? this.game : Object.keys(data.hashes)[0];
        const versions = new Map();
        for (const entry of data.hashes[name]) {
            const time = this.parseDate(entry.build_date);
            if (time === null) continue;
            const known = versions.get(entry.version_name);
            if (!known || time < known.time) {
                versions.set(entry.version_name, { version: entry.version_name, type: entry.type || 'Other', hash: entry.content_hash || '', time });
            }
        }
        this.history = [...versions.values()].sort((a, b) => a.time - b.time);
        this.history.forEach((item, i) => {
            item.number = i + 1;
            item.gap = i ? (item.time - this.history[i - 1].time) / DAY : null;
        });

        const newest = this.history.at(-1);
        const latest = data.latest?.[name] || {};
        this.latest = {
            version: latest.version || newest.version,
            type: latest.type || newest.type,
            time: this.parseDate(latest.build_date) ?? newest.time,
            client: latest.patches?.[0]?.version_to || 'Unknown'
        };
        this.files = (latest.patches || []).flatMap(patch => patch.files || []).map(file => ({
            name: file.name, size: this.parseSize(file.size), unpacked: this.parseSize(file.unpacked_size)
        }));
    }

    escape(value) {
        const div = document.createElement('div');
        div.textContent = value;
        return div.innerHTML;
    }

    formatDate(time) {
        return new Date(time).toLocaleString('en-GB', {
            day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC'
        }) + ' UTC';
    }

    size(value) {
        return value ? `${value.toFixed(2)} GB` : 'N/A';
    }

    typeInfo(type) {
        return TYPES[type] || { color: '#95a5a6', icon: 'fa-tag' };
    }

    badge(type) {
        const { color } = this.typeInfo(type);
        return `<span class="type-badge" style="color:${color};border-color:${color}">${this.escape(type)}</span>`;
    }

    setText(id, value) {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    }

    render() {
        const { latest, history, files } = this;
        const gaps = history.slice(1).map(item => item.gap);
        const average = gaps.length ? `${(gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1)} days` : 'N/A';
        const longest = gaps.length ? `${Math.round(Math.max(...gaps))} days` : 'N/A';
        this.types = [...new Set(history.map(item => item.type))];

        const sizes = files.map(f => f.size).filter(Boolean);
        const download = sizes.reduce((a, b) => a + b, 0);
        const installed = files.reduce((sum, f) => sum + f.unpacked, 0);

        // Header
        document.getElementById('latestUpdated').textContent = this.formatDate(latest.time);

        // Stat cards
        this.setText('statLatestVersion', latest.version);
        this.setText('statLatestType', latest.type);
        this.setText('statCombined', this.size(download && installed ? download + installed : 0));
        this.setText('statVersionsLogged', history.length);
        this.setText('statAverageGap', average);
        this.setText('statLongestGap', longest);

        // Latest type icon + colour
        const typeInfo = this.typeInfo(latest.type);
        const typeIcon = document.getElementById('statLatestTypeIcon');
        typeIcon.className = `fas ${typeInfo.icon}`;
        typeIcon.style.color = typeInfo.color;
        const typeValue = document.getElementById('statLatestType');
        typeValue.style.color = typeInfo.color;

        // Timeline legend
        document.getElementById('timelineLegend').innerHTML =
            this.types.map(type => this.badge(type)).join('');

        // Type dropdown options
        const select = document.getElementById('typeSelect');
        select.innerHTML = `<option value="all">All Types</option>` +
            this.types.map(type => `<option>${this.escape(type)}</option>`).join('');

        this.renderRows('all');
    }

    renderRows(type) {
        document.getElementById('historyBody').innerHTML = this.history
            .filter(item => type === 'all' || item.type === type)
            .reverse()
            .map(item => `
                <tr>
                    <td>${item.number}</td>
                    <td><strong>${this.escape(item.version)}</strong></td>
                    <td>${this.badge(item.type)}</td>
                    <td>${this.formatDate(item.time)}</td>
                    <td>${item.gap === null ? 'First' : `${Math.round(item.gap)} days`}</td>
                    <td><code title="${this.escape(item.hash)}">${this.escape(item.hash.slice(0, 12))}</code></td>
                </tr>`).join('');
    }

    formatDate(time) {
        return new Date(time).toLocaleString('en-GB', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC'
        }) + ' UTC';
    }

    // Versions placed by build date
    timeline() {
        const styles = getComputedStyle(document.body);
        const text = styles.getPropertyValue('--text-primary').trim() || '#999';
        const muted = styles.getPropertyValue('--text-secondary').trim() || '#999';
        const history = this.history;

        const labels = {
            id: 'timelineLabels',
            afterDatasetsDraw: chart => {
                const ctx = chart.ctx;
                const points = chart.getDatasetMeta(0).data;
                ctx.save();
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                points.forEach((point, i) => {
                    const side = i % 2 ? 1 : -1;
                    ctx.strokeStyle = this.typeInfo(history[i].type).color;
                    ctx.beginPath();
                    ctx.moveTo(point.x, point.y + side * 9);
                    ctx.lineTo(point.x, point.y + side * 40);
                    ctx.stroke();
                    ctx.fillStyle = text;
                    ctx.font = '600 12px sans-serif';
                    ctx.fillText(history[i].version, point.x, point.y + side * 52);
                    ctx.fillStyle = muted;
                    ctx.font = '11px sans-serif';
                    ctx.fillText(new Date(history[i].time).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }),
                        point.x, point.y + side * 67);
                    if (i) {
                        ctx.fillStyle = text;
                        ctx.fillText(`${Math.round(history[i].gap)}d`, (points[i - 1].x + point.x) / 2, point.y - 11);
                    }
                });
                ctx.restore();
            }
        };

        this.charts.push(new Chart(document.getElementById('historyChart'), {
            type: 'line',
            data: {
                datasets: [{
                    data: history.map(item => ({ x: item.time, y: 0 })),
                    borderColor: 'rgba(255, 131, 0, 0.7)',
                    borderWidth: 3,
                    pointRadius: 7,
                    pointHoverRadius: 9,
                    pointHitRadius: 20,
                    pointBackgroundColor: history.map(item => this.typeInfo(item.type).color),
                    pointBorderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: { left: 30, right: 30 } },
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        displayColors: false,
                        callbacks: {
                            title: items => `${history[items[0].dataIndex].version} (${history[items[0].dataIndex].type})`,
                            label: item => this.formatDate(history[item.dataIndex].time),
                            afterLabel: item => item.dataIndex ? `${history[item.dataIndex].gap.toFixed(1)} days after the previous version` : 'First tracked version'
                        }
                    }
                },
                scales: {
                    x: { type: 'linear', display: false, bounds: 'data' },
                    y: { display: false, min: -1, max: 1 }
                }
            },
            plugins: [labels]
        }));
    }

    renderCharts() {
        this.charts.forEach(chart => chart.destroy());
        this.charts = [];
        this.timeline();
    }
}

document.addEventListener('DOMContentLoaded', () => new GameTracker());