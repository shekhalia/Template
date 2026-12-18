const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://vulugames.com';
const gamesFilePath = path.join(__dirname, 'games.json');

if (!fs.existsSync(gamesFilePath)) {
    console.error('Error: games.json file nahi mili!');
    process.exit(1);
}

let games;
try {
    const rawJson = fs.readFileSync(gamesFilePath, 'utf8');
    games = JSON.parse(rawJson);
    if (!Array.isArray(games)) {
        throw new Error('games.json ek array hona chahiye.');
    }
} catch (err) {
    console.error('Error: games.json parse nahi ho paayi:', err.message);
    process.exit(1);
}

// Normalize pkg_id once so lookups and paths stay consistent
games = games
    .map(g => ({
        ...g,
        pkg_id: g && g.pkg_id ? String(g.pkg_id).trim() : '',
        category: g && g.category ? String(g.category).trim() : '',
        game_name: g && g.game_name ? String(g.game_name).trim() : ''
    }))
    .filter(g => g.pkg_id && g.game_name);

console.log(`Total ${games.length} valid games successfully load ho chuke hain.`);

function escapeHtml(str = '') {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeXml(str = '') {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function sanitizeMdText(str = '') {
    return String(str)
        .replace(/[\r\n]+/g, ' ')
        .replace(/\[/g, '(')
        .replace(/\]/g, ')')
        .trim();
}

function getLogoPath(game) {
    const logo = game.logo ? String(game.logo).trim() : '';
    if (logo.startsWith('http://') || logo.startsWith('https://')) {
        return logo;
    }
    const cleanLogo = logo.replace(/^\/+/, '');
    return `/logo/${cleanLogo || 'default.png'}`;
}

function replaceBlock(html, startMarker, endMarker, replacementHtml) {
    const startIdx = html.indexOf(startMarker);
    const endIdx = html.indexOf(endMarker);
    if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
        return { html, updated: false };
    }
    const before = html.slice(0, startIdx + startMarker.length);
    const after = html.slice(endIdx);
    return {
        html: `${before}\n${replacementHtml}\n${after}`,
        updated: true
    };
}

function createGameCard(game) {
    const logoPath = escapeHtml(getLogoPath(game));
    const pkgUrl = escapeHtml(`/package/${encodeURIComponent(game.pkg_id)}/`);
    const safeName = escapeHtml(game.game_name);

    return `
    <a class="featured__item" href="${pkgUrl}">
        <article class="featured__card">
            <div class="featured__thumb-wrap">
                <img class="featured__thumb" src="${logoPath}" alt="${safeName}" loading="lazy" decoding="async" width="180" height="180">
            </div>
            <h3 class="featured__name">${safeName}</h3>
        </article>
    </a>`;
}

function createRankGameCard(game, index) {
    const logoPath = escapeHtml(getLogoPath(game));
    const pkgUrl = escapeHtml(`/package/${encodeURIComponent(game.pkg_id)}/`);
    const safeName = escapeHtml(game.game_name);
    const rankClass = index < 3 ? `rank-${index + 1}` : '';

    return `
    <a class="rank-item" href="${pkgUrl}">
        <div class="rank-num ${rankClass}">${index + 1}</div>
        <div class="rank-thumb">
            <img src="${logoPath}" alt="${safeName}" width="50" height="50" loading="lazy" decoding="async">
        </div>
        <div class="rank-main">
            <div class="rank-title">${safeName}</div>
        </div>
    </a>`;
}

function extractMetaFromHtml(html) {
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descMatch =
        html.match(/<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']/i) ||
        html.match(/<meta\s+content=["']([\s\S]*?)["']\s+name=["']description["']/i);

    return {
        title: titleMatch ? titleMatch[1].trim() : '',
        description: descMatch ? descMatch[1].trim() : ''
    };
}

function generateLlmsTxt(gamesList) {
    const lines = [
        '# Vulugames',
        '',
        '> Vulugames is a website for browsing popular real money games and related information.',
        '',
        '## Main',
        '',
        `- [Vulugames](${BASE_URL}/): Browse popular real money games`,
        '',
        '## Package',
        ''
    ];

    const seenSlugs = new Set();

    gamesList.forEach(game => {
        const slug = game.pkg_id;
        if (seenSlugs.has(slug)) return;
        seenSlugs.add(slug);

        const pkgHtmlPath = path.join(__dirname, 'package', slug, 'index.html');
        let title = game.game_name;
        let desc =
            game.description ||
            game.short_description ||
            game.desc ||
            `Download ${game.game_name} APK on Vulugames`;

        if (fs.existsSync(pkgHtmlPath)) {
            const html = fs.readFileSync(pkgHtmlPath, 'utf8');
            const meta = extractMetaFromHtml(html);
            if (meta.title) title = meta.title;
            if (meta.description) desc = meta.description;
        }

        const safeTitle = sanitizeMdText(title);
        const safeDesc = sanitizeMdText(desc);
        lines.push(`- [${safeTitle}](${BASE_URL}/package/${slug}): ${safeDesc}`);
    });

    lines.push(
        '',
        '## More',
        '',
        `- [Terms of Use & Disclaimer](${BASE_URL}/terms.html): Read the Terms of Use for vulugames.com. Understand our rules, user responsibilities, and disclaimers regarding the download and use of APK files`,
        `- [VULU - Contact us](${BASE_URL}/contact.html): Contact page for VULU`,
        `- [About us](${BASE_URL}/about.html): About VULU Team`,
        `- [Other Games](${BASE_URL}/other): Browse and download Other games`,
        `- [Privacy Policy - Data Protection](${BASE_URL}/privacy-policy.html): Your privacy is our priority. Learn how vulugames.com collects, uses, and protects your personal data and cookies while you browse and download apps`,
        `- [All Yono Games](${BASE_URL}/yono): Browse and download Yono games`,
        `- [DMCA Copyright Policy & Compliance](${BASE_URL}/disclaimer.html): vulugames.com respects intellectual property rights and complies with the DMCA. Learn how to submit a copyright infringement notification or takedown request`,
        `- [Competition Games Soft](${BASE_URL}/cgs): Browse and download Competition Games Soft`,
        `- [All Diwa Games](${BASE_URL}/diwa): Browse and download Diwa games`,
        ''
    );

    fs.writeFileSync(path.join(__dirname, 'llms.txt'), lines.join('\n'), 'utf8');
    console.log(`llms.txt successfully generate ho gaya hai (${seenSlugs.size} packages)!`);
}

async function main() {
    const newReleasesAll = games.filter(g => Boolean(g.new_release));
    const popularAll = games.filter(g => Boolean(g.popular));

    // 1. Update Homepage (index.html)
    const indexPath = path.join(__dirname, 'index.html');
    if (fs.existsSync(indexPath)) {
        const indexHtml = fs.readFileSync(indexPath, 'utf8');
        const newReleaseHtml = newReleasesAll.slice(0, 24).map(createGameCard).join('\n');
        const res = replaceBlock(indexHtml, '<!-- GAMES_START -->', '<!-- GAMES_END -->', newReleaseHtml);

        if (res.updated) {
            fs.writeFileSync(indexPath, res.html, 'utf8');
            console.log('Homepage (index.html) successfully update ho gaya hai!');
        }
    }

    // 2. Update Category Pages
    const uniqueCategories = [...new Set(games.map(g => g.category).filter(Boolean))];
    uniqueCategories.forEach(cat => {
        const catPath = path.join(__dirname, cat, 'index.html');
        if (fs.existsSync(catPath)) {
            const catHtml = fs.readFileSync(catPath, 'utf8');
            const catGamesHtml = newReleasesAll
                .filter(g => g.category === cat)
                .slice(0, 24)
                .map(createGameCard)
                .join('\n');

            const res = replaceBlock(catHtml, '<!-- GAMES_START -->', '<!-- GAMES_END -->', catGamesHtml);
            if (res.updated) {
                fs.writeFileSync(catPath, res.html, 'utf8');
                console.log(`Category page (${cat}/index.html) successfully update ho gaya hai!`);
            }
        }
    });

    // 3. Update Package Pages
    const top12NewHtml = newReleasesAll.slice(0, 12).map(createGameCard).join('\n');
    const pop12Html = popularAll.slice(0, 12).map((g, idx) => createRankGameCard(g, idx)).join('\n');

    games.forEach(game => {
        const pkgHtmlPath = path.join(__dirname, 'package', game.pkg_id, 'index.html');
        if (!fs.existsSync(pkgHtmlPath)) return;

        let pkgContent = fs.readFileSync(pkgHtmlPath, 'utf8');

        const category4 = games
            .filter(g => g.category === game.category && g.pkg_id !== game.pkg_id)
            .slice(0, 4);
        const cat4Html = category4.map(createGameCard).join('\n');

        const r1 = replaceBlock(pkgContent, '<!-- NEW_12_START -->', '<!-- NEW_12_END -->', top12NewHtml);
        const r2 = replaceBlock(r1.html, '<!-- CAT_4_START -->', '<!-- CAT_4_END -->', cat4Html);
        const r3 = replaceBlock(r2.html, '<!-- POP_12_START -->', '<!-- POP_12_END -->', pop12Html);

        if (r1.updated || r2.updated || r3.updated) {
            fs.writeFileSync(pkgHtmlPath, r3.html, 'utf8');
        }
    });

    // 4. Generate sitemap.xml automatically
    const today = new Date().toISOString().split('T')[0];
    const staticPages = [
        '/',
        '/about.html',
        '/contact.html',
        '/disclaimer.html',
        '/privacy-policy.html',
        '/terms.html'
    ];

    const categoryUrls = uniqueCategories
        .filter(cat => fs.existsSync(path.join(__dirname, cat, 'index.html')))
        .map(cat => `/${cat}/`);

    const gameUrls = [...new Set(
        games
            .filter(g => fs.existsSync(path.join(__dirname, 'package', g.pkg_id, 'index.html')))
            .map(g => `/package/${g.pkg_id}/`)
    )];

    const allUrls = [...new Set([...staticPages, ...categoryUrls, ...gameUrls])];

    const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(route => `  <url>
    <loc>${escapeXml(BASE_URL + route)}</loc>
    <lastmod>${today}</lastmod>
  </url>`).join('\n')}
</urlset>
`;

    fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), sitemapXml, 'utf8');
    console.log(`sitemap.xml successfully generate ho gaya hai (${allUrls.length} URLs)!`);

    // 5. Generate llms.txt automatically
    generateLlmsTxt(games);

    console.log('Build process 100% successfully complete ho gaya hai!');
}

main();
