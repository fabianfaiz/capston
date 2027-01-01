// Efek bayangan lembut untuk garis, titik, dan tooltip grafik Chart.js.
// Dipakai bersama oleh grafik publik (Transparansi) dan Dashboard Admin.

function withAlpha(color, alpha) {
    const value = String(color || '').trim();

    // #RRGGBB
    const hex = value.match(/^#([0-9a-f]{6})$/i);
    if (hex) {
        const n = parseInt(hex[1], 16);
        const r = (n >> 16) & 255;
        const g = (n >> 8) & 255;
        const b = n & 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    // #RGB
    const shortHex = value.match(/^#([0-9a-f]{3})$/i);
    if (shortHex) {
        const [r, g, b] = shortHex[1].split('').map((c) => parseInt(c + c, 16));
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    // rgb()/rgba()
    const rgb = value.match(/^rgba?\(([^)]+)\)$/i);
    if (rgb) {
        const parts = rgb[1].split(',').map((p) => parseFloat(p));
        if (parts.length >= 3) {
            return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`;
        }
    }

    return `rgba(15, 23, 42, ${alpha})`;
}

export const chartShadowPlugin = {
    id: 'assholihinChartShadow',
    beforeDatasetDraw(chart, args) {
        const { ctx } = chart;
        const dataset = chart.data.datasets?.[args.index];
        if (!ctx || !dataset) return;
        ctx.save();
        ctx.shadowColor = withAlpha(dataset.borderColor || dataset.backgroundColor, 0.32);
        ctx.shadowBlur = 12;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 5;
    },
    afterDatasetDraw(chart) {
        chart.ctx?.restore();
    },
    beforeTooltipDraw(chart) {
        const { ctx } = chart;
        if (!ctx) return;
        ctx.save();
        ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 8;
    },
    afterTooltipDraw(chart) {
        chart.ctx?.restore();
    }
};

export default chartShadowPlugin;
