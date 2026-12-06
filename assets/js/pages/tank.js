// Initialize variables
let allTanksData = [];
let currentTankId = null;
let currentTankType = 'Unknown';
let currentTankAgents = [];
let comparisonTanks = JSON.parse(localStorage.getItem('tankComparison')) || [];

// Tank Page JS for HEAT Labs
document.addEventListener('DOMContentLoaded', function() {
    // Get tank ID from meta tag
    const tankIdMeta = document.querySelector('meta[name="tank-id"]');
    const tankId = tankIdMeta ? tankIdMeta.content : null;

    // Initialize tabs
    initializeTankTabs();

    // Fetch and display view count
    fetchViewCount().then(views => {
        displayViewCounter(views);
    });

    // If tank ID is specified, fetch and populate tank data
    if (tankId) {
        fetchTankData(tankId);
    }

    // Initialize gamemode selector functionality
    const gamemodeButtons = document.querySelectorAll('.gamemode-btn');
    const gamemodeSections = document.querySelectorAll('.gamemode-section');

    // Set up click handlers for gamemode buttons
    gamemodeButtons.forEach(button => {
        button.addEventListener('click', function() {
            // Remove active class from all buttons
            gamemodeButtons.forEach(btn => btn.classList.remove('active'));

            // Add active class to clicked button
            this.classList.add('active');

            // Get the gamemode to show
            const gamemode = this.dataset.gamemode;

            // Hide all gamemode sections
            gamemodeSections.forEach(section => {
                section.classList.remove('active');
            });

            // Show the selected gamemode section
            document.getElementById(gamemode).classList.add('active');

            // Update URL hash if needed
            window.location.hash = gamemode;
        });
    });

    // Check for hash on page load to set initial gamemode
    if (window.location.hash) {
        const initialGamemode = window.location.hash.substring(1);
        const initialButton = document.querySelector(`.gamemode-btn[data-gamemode="${initialGamemode}"]`);
        if (initialButton) {
            initialButton.click();
        }
    }

    // Initialize agent modals
    initializeAgentModals();

    // Initialize any interactive elements specific to tank pages
    initializeTankPageElements();

    // Initialize comparison button
    initializeComparisonButton();
});

// ===== TABS FUNCTIONALITY =====
function initializeTankTabs() {
    const tabButtons = document.querySelectorAll('.tank-tab-btn');
    const tabPanels = document.querySelectorAll('.tank-tab-panel');

    if (!tabButtons.length || !tabPanels.length) {
        console.warn('Tank tabs not found');
        return;
    }

    // Check for hash on page load to set initial tab
    const hash = window.location.hash.substring(1);
    const validTabs = Array.from(tabButtons).map(btn => btn.dataset.tab);

    if (hash && validTabs.includes(hash)) {
        // Activate the tab from hash
        activateTab(hash, tabButtons, tabPanels);
    }

    // Set up click handlers for tab buttons
    tabButtons.forEach(button => {
        button.addEventListener('click', function() {
            const tabId = this.dataset.tab;
            activateTab(tabId, tabButtons, tabPanels);

            // Update URL hash without scrolling
            history.replaceState(null, null, `#${tabId}`);

            // Re-init charts when performance tab is shown
            if (tabId === 'tab-performance') {
                setTimeout(() => {
                    if (typeof initializeCharts === 'function') {
                        initializeCharts();
                    }
                }, 100);
            }

            // Re-init gallery when gallery tab is shown
            if (tabId === 'tab-summary') {
                setTimeout(() => {
                    initializeImageGallery();
                }, 100);
            }
        });
    });

    // Listen for hash changes
    window.addEventListener('hashchange', function() {
        const newHash = window.location.hash.substring(1);
        if (newHash && validTabs.includes(newHash)) {
            activateTab(newHash, tabButtons, tabPanels);
        }
    });
}

function activateTab(tabId, tabButtons, tabPanels) {
    // Remove active class from all buttons
    tabButtons.forEach(btn => btn.classList.remove('active'));

    // Add active class to the target button
    const targetButton = document.querySelector(`.tank-tab-btn[data-tab="${tabId}"]`);
    if (targetButton) {
        targetButton.classList.add('active');

        // Scroll the tab into view (for mobile horizontal scroll)
        targetButton.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
            inline: 'center'
        });
    }

    // Hide all panels
    tabPanels.forEach(panel => panel.classList.remove('active'));

    // Show the target panel
    const targetPanel = document.getElementById(tabId);
    if (targetPanel) {
        targetPanel.classList.add('active');
    }
}

async function fetchViewCount() {
    try {
        // Get the tracking pixel URL from the meta tag
        const trackingPixel = document.querySelector('.heatlabs-tracking-pixel');
        if (!trackingPixel || !trackingPixel.src) {
            return {
                totalViews: 0
            };
        }

        // Extract the image filename from the tracking pixel URL
        const imageName = trackingPixel.src.split('/').pop();

        // Build the stats API URL
        const statsApiUrl = `https://views.heatlabs.net/api/stats?image=${imageName}`;
        const response = await fetch(statsApiUrl);

        if (!response.ok) {
            throw new Error('Failed to load view count');
        }
        return await response.json();
    } catch (error) {
        console.error('Error loading view count:', error);
        return {
            totalViews: 0
        }; // Return 0 if there's an error
    }
}

// Function to display view counter in the tank header
function displayViewCounter(views) {
    const tankMeta = document.querySelector('.tank-hero-header .tank-meta');
    if (tankMeta) {
        // Remove existing view counter if it exists
        const existingCounter = tankMeta.querySelector('.map-views-counter');
        if (existingCounter) {
            existingCounter.remove();
        }

        // Create view counter
        const viewCounter = document.createElement('span');
        viewCounter.className = 'map-views-counter';
        viewCounter.innerHTML = `
            <i class="fas fa-eye"></i>
            <span class="map-views-count">${views.totalViews.toLocaleString()}</span> views
        `;

        // Append views counter at the end
        tankMeta.appendChild(viewCounter);
    }
}

// Fetch and display related guides for tanks
async function fetchAndDisplayRelatedGuides(tankSlug) {
    try {
        const response = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/guides.json');
        if (!response.ok) {
            throw new Error('Failed to load guides data');
        }

        const data = await response.json();
        const allGuides = data.posts || [];

        // Filter guides that are relevant to this tank
        const relevantGuides = allGuides.filter(guide => {
            if (!guide.sections) return false;
            // Split sections by comma and trim whitespace
            const sections = guide.sections.split(',').map(s => s.trim());
            // Check if 'allTanks' is in sections OR if the tank slug is in sections
            return sections.includes('allTanks') || sections.includes(tankSlug);
        });

        // Get the top 3 latest guides (based on raw_date)
        const sortedGuides = relevantGuides.sort((a, b) => {
            return new Date(b.raw_date) - new Date(a.raw_date);
        });

        const top3Guides = sortedGuides.slice(0, 3);

        // Update the Related Guides sidebar section
        updateRelatedGuidesSidebar(top3Guides);

        return top3Guides;

    } catch (error) {
        console.error('Error loading guides data:', error);
        // Show fallback message
        updateRelatedGuidesSidebar([]);
        return [];
    }
}

// Function to update the Related Guides sidebar section for tanks
function updateRelatedGuidesSidebar(guides) {
    // Find the Related Guides card
    const sidebarCards = document.querySelectorAll('.sidebar-card');
    let relatedGuidesCard = null;

    sidebarCards.forEach(card => {
        const h3 = card.querySelector('h3');
        if (h3 && h3.textContent.trim() === 'Related Guides') {
            relatedGuidesCard = card;
        }
    });

    if (!relatedGuidesCard) {
        console.warn('Related Guides card not found in DOM');
        return;
    }

    // Get the container where guides are displayed
    const guideContainer = relatedGuidesCard.querySelector('.related-guide');
    const buttonContainer = relatedGuidesCard.querySelector('.button');

    if (!guideContainer) {
        console.warn('Guide container not found in Related Guides card');
        return;
    }

    // If no guides available, show a message
    if (!guides || guides.length === 0) {
        guideContainer.innerHTML = `
            <h4><a href="../resources/contact-us">No Guides Available Yet</a></h4>
            <p>We're still working on writing guides for this section. If you've got helpful info to share, click right here to submit your own guide!</p>
        `;
        return;
    }

    // Build the HTML for the guides
    let guidesHTML = '';
    guides.forEach(guide => {
        // Determine the link URL
        let linkUrl = guide.slug;
        // If it's an official guide with a full URL, use it as-is
        // Otherwise, build the relative path
        if (!linkUrl.startsWith('http://') && !linkUrl.startsWith('https://')) {
            linkUrl = `../guides/${linkUrl}`;
        }

        guidesHTML += `
            <div class="related-guide">
                <h4>
                    <a href="${linkUrl}">${guide.title}</a>
                </h4>
                <p>${guide.description || ''}</p>
            </div>
        `;
    });

    // Update the guide container
    guideContainer.innerHTML = guidesHTML;

    // Ensure the "View all Guides" button exists
    if (!buttonContainer) {
        const newButtonContainer = document.createElement('div');
        newButtonContainer.className = 'button text-center';
        newButtonContainer.innerHTML = `<a href="../guides">View all Guides</a>`;
        relatedGuidesCard.appendChild(newButtonContainer);
    } else {
        // Update existing button if needed
        buttonContainer.innerHTML = `<a href="../guides">View all Guides</a>`;
    }
}

function isValidTankStats(stats) {
    if (!stats) return false;

    // Check each category for non-zero values
    const categories = ['FIREPOWER', 'MOBILITY', 'SURVIVABILITY', 'RECON', 'UTILITY'];
    return categories.some(category => {
        if (!stats[category]) return false;
        return Object.values(stats[category]).some(val => {
            const num = parseFloat(val);
            // Also check for negative values (like gun depression which shows as "-0")
            return !isNaN(num) && num !== 0;
        });
    });
}

// Helper function to format and style credit badges
function getCreditBadge(credits) {
    if (!credits || credits === 'Unknown' || credits === '0' || credits === '') {
        return {
            display: 'Unknown',
            icon: 'fa-question-circle',
            className: 'unknown'
        };
    }

    const lower = String(credits).toLowerCase();

    if (lower === 'free' || lower === 'free tank' || lower === 'free tank') {
        return {
            display: 'Free',
            icon: 'fa-gift',
            className: 'free'
        };
    }

    if (lower === 'starter tank' || lower === 'starter') {
        return {
            display: 'Starter',
            icon: 'fa-star',
            className: 'starter'
        };
    }

    if (lower.includes('free in battle pass') || lower.includes('battle pass')) {
        return {
            display: 'Battle Pass',
            icon: 'fa-trophy',
            className: 'battle-pass'
        };
    }

    // Check if it's a number string
    const num = parseInt(String(credits).replace(/,/g, ''));
    if (!isNaN(num) && num > 0) {
        return {
            display: num.toLocaleString() + '',
            icon: 'fa-coins',
            className: ''
        };
    }

    return {
        display: credits,
        icon: 'fa-coins',
        className: ''
    };
}

async function fetchAndPopulateVideos(tankSlug) {
    const videoShowcaseSection = document.querySelector('.tank-tab-panel#tab-videos');
    if (!videoShowcaseSection) {
        console.warn('Video showcase section not found');
        return;
    }

    try {
        // Fetch videos
        const videosResponse = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/videos.json');
        const videosData = await videosResponse.json();

        if (!videosData.videos || videosData.videos.length === 0) {
            console.warn('No videos found in videos.json');
            return;
        }

        // Filter videos by tank slug/topic
        const tankVideos = videosData.videos.filter(video =>
            video.topic && video.topic.toLowerCase() === tankSlug.toLowerCase()
        );

        if (tankVideos.length === 0) {
            console.log(`No videos found for tank: ${tankSlug}`);
            return;
        }

        // Sort by date (newest first) and get latest 4
        const sortedVideos = tankVideos.sort((a, b) => {
            // Parse dates in DD/MM/YYYY format
            const parseDate = (dateStr) => {
                const parts = dateStr.split('/');
                // DD/MM/YYYY
                return new Date(parts[2], parts[1] - 1, parts[0]);
            };
            const dateA = parseDate(a.date);
            const dateB = parseDate(b.date);
            return dateB - dateA;
        });

        const latestVideos = sortedVideos.slice(0, 4);

        // Populate the video showcase
        populateVideos(videoShowcaseSection, latestVideos);

    } catch (error) {
        console.error('Error fetching videos data:', error);
    }
}

function populateVideos(section, videos) {
    // Find the video grid container
    const existingGrid = section.querySelector('.grid');
    if (!existingGrid) {
        console.warn('Video grid container not found');
        return;
    }

    // Find the CTA container
    const ctaCard = section.querySelector('.video-card .video-info.text-center');
    const ctaCardElement = ctaCard ? ctaCard.closest('.video-card') : null;

    // If no videos, just ensure the CTA is shown alone
    if (!videos || videos.length === 0) {
        // Reset grid to single column and keep only the CTA
        existingGrid.className = 'grid grid-cols-1 md:grid-cols-1 gap-8 my-8';

        // Remove any video cards that aren't the CTA
        existingGrid.querySelectorAll('.video-card').forEach(card => {
            if (card !== ctaCardElement) {
                card.remove();
            }
        });

        // Make sure CTA exists
        if (!existingGrid.querySelector('.video-card .video-info.text-center')) {
            const newCtaGrid = document.createElement('div');
            newCtaGrid.className = 'grid grid-cols-1 md:grid-cols-1 gap-8 my-8';
            newCtaGrid.innerHTML = `
                <div class="video-card">
                    <div class="video-info text-center">
                        <h4>Want to help improve this page?</h4>
                        <p class="video-description">Share videos from your favorite creators that showcase this tank, or send in your own! If you're a content creator and have featured this tank in your content, reach out to us, we'd love to highlight your work here!</p>
                    </div>
                </div>
            `;
            section.appendChild(newCtaGrid);
        }
        return;
    }

    // Determine grid layout based on number of videos
    let gridClasses = 'grid gap-8';
    let videoGridWrapper;

    if (videos.length === 1) {
        // Single large video
        gridClasses += ' grid-cols-1 md:grid-cols-1';
    } else if (videos.length === 2) {
        // Two videos side by side
        gridClasses += ' grid-cols-1 md:grid-cols-2';
    } else {
        // 3 or more videos: 2-column grid
        gridClasses += ' grid-cols-1 md:grid-cols-2';
    }

    // Create a wrapper for the videos
    videoGridWrapper = document.createElement('div');
    videoGridWrapper.className = gridClasses;

    // Create video cards
    videos.forEach((video, index) => {
        const videoCard = document.createElement('div');
        videoCard.className = 'video-card';

        // For 3 videos, make the first video span both columns (large format)
        if (videos.length === 3 && index === 0) {
            videoCard.classList.add('md:col-span-2');
        }

        // Extract video ID from YouTube URL
        let videoId = '';
        const url = video.url || '';
        if (url.includes('v=')) {
            videoId = url.split('v=')[1].split('&')[0];
        } else if (url.includes('youtu.be/')) {
            videoId = url.split('youtu.be/')[1].split('?')[0];
        } else if (url.includes('/embed/')) {
            videoId = url.split('/embed/')[1].split('?')[0];
        }

        const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}`;

        videoCard.innerHTML = `
            <div class="video-thumbnail">
                <iframe width="100%" height="315"
                    src="${embedUrl}"
                    title="${video.title || 'Video'}"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowfullscreen
                    class="rounded-t-lg">
                </iframe>
            </div>
            <div class="video-info">
                <h4>${video.title || 'Untitled Video'}</h4>
                <p class="video-author">by ${video.author || 'Unknown Creator'}</p>
                <p class="video-date" style="font-size: 0.8rem; color: var(--text-secondary);">${video.date || ''}</p>
            </div>
        `;
        videoGridWrapper.appendChild(videoCard);
    });

    // Replace the old grid content with the new video grid, but preserve the CTA
    // First, remove all video cards from the existing grid except the CTA
    existingGrid.querySelectorAll('.video-card').forEach(card => {
        if (card !== ctaCardElement) {
            card.remove();
        }
    });

    // Insert the new video grid before the CTA if CTA exists, otherwise just append
    if (ctaCardElement && existingGrid.contains(ctaCardElement)) {
        existingGrid.insertBefore(videoGridWrapper, ctaCardElement);
    } else {
        existingGrid.appendChild(videoGridWrapper);

        // Re-add CTA if it was lost
        if (!existingGrid.querySelector('.video-card .video-info.text-center')) {
            const newCtaGrid = document.createElement('div');
            newCtaGrid.className = 'video-card';
            newCtaGrid.innerHTML = `
                <div class="video-info text-center">
                    <h4>Want to help improve this page?</h4>
                    <p class="video-description">Share videos from your favorite creators that showcase this tank, or send in your own! If you're a content creator and have featured this tank in your content, reach out to us, we'd love to highlight your work here!</p>
                </div>
            `;
            existingGrid.appendChild(newCtaGrid);
        }
    }
    existingGrid.className = 'grid grid-cols-1 gap-8 my-8';
}

// Function to fetch tank data based on ID
async function fetchTankData(tankId) {
    try {
        // First fetch the tanks.json to get the tank details
        const tanksResponse = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/tanks.json');
        const tanksData = await tanksResponse.json();

        // Find the tank with matching ID
        const tank = tanksData.find(t => t.id.toString() === tankId.toString());

        if (!tank) {
            console.error('Tank not found with ID:', tankId);
            return;
        }

        // Store current tank data for later use
        currentTankId = tank.id;
        currentTankType = tank.type;

        // Update page elements with tank data
        updateTankPageElements(tank);

        // Populate the loadout picker
        populateLoadoutPicker(tank.slots);

        // Populate core statistics
        populateCoreStatistics(tank.statistics || {
            lethality: 0,
            mobility: 0,
            survivability: 0,
            utility: 0
        });

        // Populate gallery images
        populateTankGallery(tank.gallery);

        // Fetch and populate agents data if available
        if (tank.agents) {
            await fetchAndPopulateAgents(tank.agents, tank.id, tank);
        }

        // Fetch stock data if available
        if (tank.stock) {
            await fetchAndPopulateStockData(tank.stock, tank.id, tank.slug);
        }

        // Fetch abilities data if available
        if (tank.abilities) {
            await fetchAndPopulateAbilities(tank.abilities, tank.id);
        }

        // Fetch builds data if available
        if (tank.builds) {
            await fetchAndPopulateBuilds(tank.builds, tank.id);
        }

        // Fetch missions data if available
        if (tank.missions) {
            await fetchAndPopulateMissions(tank.missions, tank.name, tank.slug);
            // Initialize missions filter after missions are loaded
            initializeMissionsFilter();
        }

        // Fetch details data if available
        if (tank.details) {
            await fetchAndPopulateDetails(tank.details);
        }

        // Fetch videos data if tank has a slug
        if (tank.slug) {
            await fetchAndPopulateVideos(tank.slug);
        }

        // Fetch and display related guides
        if (tank.slug) {
            await fetchAndDisplayRelatedGuides(tank.slug);
        }

    } catch (error) {
        console.error('Error fetching tank data:', error);
    }
}

// Equipment & Modules
function populateLoadoutPicker(slots) {
    const pickerContainer = document.getElementById('loadoutPickerContainer');
    if (!pickerContainer) {
        console.warn('Loadout picker container not found');
        return;
    }

    // Default slots if none provided
    const defaultSlots = {
        equipments: ['Primary Equipment', 'Secondary Equipment'],
        modules: [
            'Ability Module',
            'Ability Module',
            'Firepower Module',
            'Mobility Module',
            'Recon Module',
            'Utility Module'
        ]
    };

    const tankSlots = slots || defaultSlots;

    // Build equipment slots (first 2)
    const equipments = tankSlots.equipments || defaultSlots.equipments;

    // Build module slots (next 6)
    let modules = tankSlots.modules || defaultSlots.modules;

    // Ensure we always have exactly 6 module slots
    if (modules.length < 6) {
        const padding = ['Utility Module', 'Recon Module', 'Mobility Module', 'Firepower Module', 'Ability Module', 'Toughness Module'];
        while (modules.length < 6) {
            modules.push(padding[modules.length % padding.length]);
        }
    } else if (modules.length > 6) {
        modules = modules.slice(0, 6);
    }

    // Build the HTML
    let slotsHTML = '';

    // Equipment slots with equipment icon
    equipments.forEach((slotName, index) => {
        const isUnknown = !slotName || slotName.toLowerCase() === 'unknown slot' || slotName.toLowerCase() === 'unknown';
        const displayName = isUnknown ? 'Unknown Equipment' : slotName;
        slotsHTML += `
            <div class="loadout-slot equipment-slot" data-slot-type="equipment" data-slot-index="${index}">
                <i class="fas fa-toolbox"></i>
                <div class="loadout-slot-tooltip">
                    <span class="slot-type-label">Equipment ${index + 1}</span>
                    <span class="slot-name-label">${displayName}</span>
                </div>
            </div>
        `;
    });

    // Divider between equipment and modules
    slotsHTML += `<div class="loadout-slot-divider"></div>`;

    // Module slots with SVG icons
    modules.forEach((slotName, index) => {
        const isUnknown = !slotName || slotName.toLowerCase() === 'unknown slot' || slotName.toLowerCase() === 'unknown';
        const displayName = isUnknown ? 'Unknown Module' : slotName;

        // Determine which SVG icon to use based on module type
        let iconUrl = 'https://cdn7.heatlabs.net/slots/utility.svg'; // default fallback
        const lowerName = displayName.toLowerCase();

        if (lowerName.includes('ability')) {
            iconUrl = 'https://cdn7.heatlabs.net/slots/ability.svg';
        } else if (lowerName.includes('firepower')) {
            iconUrl = 'https://cdn7.heatlabs.net/slots/firepower.svg';
        } else if (lowerName.includes('mobility')) {
            iconUrl = 'https://cdn7.heatlabs.net/slots/mobility.svg';
        } else if (lowerName.includes('recon')) {
            iconUrl = 'https://cdn7.heatlabs.net/slots/recon.svg';
        } else if (lowerName.includes('toughness')) {
            iconUrl = 'https://cdn7.heatlabs.net/slots/toughness.svg';
        } else if (lowerName.includes('utility')) {
            iconUrl = 'https://cdn7.heatlabs.net/slots/utility.svg';
        }

        slotsHTML += `
            <div class="loadout-slot module-slot" data-slot-type="module" data-slot-index="${index}">
                <img src="${iconUrl}" alt="${displayName}" class="loadout-slot-icon">
                <div class="loadout-slot-tooltip">
                    <span class="slot-type-label">Module ${index + 1}</span>
                    <span class="slot-name-label">${displayName}</span>
                </div>
            </div>
        `;
    });

    pickerContainer.innerHTML = slotsHTML;
}

// CORE STATISTICS
function populateCoreStatistics(statistics) {
    const coreStatsBox = document.querySelector('.core-stats-box');
    if (!coreStatsBox) {
        console.warn('Core statistics box not found');
        return;
    }

    // Default values if statistics is not provided
    const defaultStats = {
        lethality: 0,
        mobility: 0,
        survivability: 0,
        utility: 0
    };

    const stats = statistics || defaultStats;

    // Map of stat keys to their display names (for logging/fallback)
    const statKeys = ['lethality', 'mobility', 'survivability', 'utility'];

    statKeys.forEach(key => {
        const row = coreStatsBox.querySelector(`.core-stat-row[data-stat="${key}"]`);
        if (!row) return;

        const fillElement = row.querySelector('.core-stat-fill');
        const valueElement = row.querySelector('.core-stat-value');

        if (!fillElement || !valueElement) return;

        // Get the value, clamp between 0 and 100
        let value = parseFloat(stats[key]);
        if (isNaN(value)) value = 0;
        value = Math.max(0, Math.min(100, value));

        // Update the fill width
        fillElement.style.width = `${value}%`;

        // Update the numeric value
        valueElement.textContent = Math.round(value);

        // Set the color level based on the value
        fillElement.setAttribute('data-level', getCoreStatLevel(value));

        // Add animation class (remove first to restart animation if needed)
        fillElement.classList.remove('animate');
        // Trigger reflow to restart animation
        void fillElement.offsetWidth;
        fillElement.classList.add('animate');
    });
}

function getCoreStatLevel(value) {
    if (value >= 80) return 'very-high';
    if (value >= 60) return 'high';
    if (value >= 40) return 'medium';
    if (value >= 20) return 'low';
    return 'very-low';
}

function updateCoreStatistics(statistics) {
    populateCoreStatistics(statistics);
}

// Populate the tank gallery with images
function populateTankGallery(gallery) {
    const galleryContainer = document.getElementById('tankGalleryContainer');
    if (!galleryContainer) {
        console.warn('Gallery container not found');
        return;
    }

    // Clear existing content
    galleryContainer.innerHTML = '';

    // Define the views to display with their labels
    const views = [
        { key: 'image_1', label: 'Front View' },
        { key: 'image_2', label: 'Rear View' },
        { key: 'image_3', label: 'Side View' },
        { key: 'image_4', label: 'Top View' }
    ];

    // Filter out views that have placeholder or missing images
    const availableViews = views.filter(view => {
        const imageUrl = gallery[view.key];
        // Check if image exists and is not the placeholder
        return imageUrl &&
               imageUrl.trim() !== '' &&
               !imageUrl.includes('imagecomingsoon.webp');
    });

    // If no real images are available, show placeholder message
    if (availableViews.length === 0) {
        galleryContainer.innerHTML = `
            <div class="col-span-2 text-center py-4 text-gray-500">
                <i class="fas fa-image fa-2x mb-2"></i>
                <p>No gallery images available</p>
            </div>
        `;
        return;
    }

    // Create gallery items for each available view
    availableViews.forEach(view => {
        const imageUrl = gallery[view.key];
        const thumbnail = document.createElement('a');
        thumbnail.className = 'gallery-thumbnail';
        thumbnail.href = imageUrl;
        thumbnail.setAttribute('data-gallery-image', view.key);

        const img = document.createElement('img');
        img.src = imageUrl;
        img.alt = view.label;
        img.loading = 'lazy';

        // Add error handling for broken images
        img.onerror = function() {
            this.src = 'https://cdn5.heatlabs.net/placeholder/imagecomingsoon.webp';
            this.alt = 'Image not available';
        };

        thumbnail.appendChild(img);
        galleryContainer.appendChild(thumbnail);
    });

    // Re-initialize the image gallery to include new images
    setTimeout(() => {
        // Re-initialize the image gallery to include the new images
        initializeImageGallery();
    }, 100);
}

// Function to fetch and populate details
async function fetchAndPopulateDetails(detailsUrl) {
    try {
        console.log('Fetching details from:', detailsUrl);
        const detailsResponse = await fetch(detailsUrl);
        const detailsData = await detailsResponse.json();
        console.log('Details data loaded:', detailsData);

        // Populate strengths and weaknesses
        if (detailsData.strengths_and_weaknesses) {
            populateStrengthsWeaknesses(detailsData.strengths_and_weaknesses);
        }

        // Populate tank summary
        if (detailsData.tank_summary) {
            populateTankSummary(detailsData.tank_summary);
        }

        // Update tank description meta if available
        if (detailsData.tank_description) {
            updateTankDescription(detailsData.tank_description);
        }

    } catch (error) {
        console.error('Error fetching details data:', error);
        showDetailsPlaceholders();
    }
}

// Function to populate strengths and weaknesses
function populateStrengthsWeaknesses(data) {
    console.log('Populating strengths and weaknesses:', data);

    // Populate Strengths
    const strengthsContainer = document.querySelector('.strengths-container .strengths-accordion');
    if (strengthsContainer) {
        console.log('Found strengths container, clearing it');
        strengthsContainer.innerHTML = '';

        if (data.strengths && data.strengths.length > 0) {
            console.log('Adding strengths:', data.strengths.length);
            data.strengths.forEach((item, index) => {
                const accordionItem = createAccordionItem(item.title, item.description, index);
                strengthsContainer.appendChild(accordionItem);
            });
            // Re-initialize accordion events for strengths
            initializeAccordionEvents(strengthsContainer);
        } else {
            console.warn('No strengths data found');
            strengthsContainer.innerHTML = `
                <div class="accordion-item">
                    <div class="accordion-header">
                        <span>No strengths listed</span>
                        <i class="fas fa-chevron-down"></i>
                    </div>
                    <div class="accordion-content">
                        <p>No strength data is currently available for this tank.</p>
                    </div>
                </div>
            `;
        }
    } else {
        console.warn('Strengths container not found with selector: .strengths-container .strengths-accordion');
    }

    // Populate Weaknesses
    const weaknessesContainer = document.querySelector('.weaknesses-container .weaknesses-accordion');
    if (weaknessesContainer) {
        console.log('Found weaknesses container, clearing it');
        weaknessesContainer.innerHTML = '';

        if (data.weaknesses && data.weaknesses.length > 0) {
            console.log('Adding weaknesses:', data.weaknesses.length);
            data.weaknesses.forEach((item, index) => {
                const accordionItem = createAccordionItem(item.title, item.description, index);
                weaknessesContainer.appendChild(accordionItem);
            });
            // Re-initialize accordion events for weaknesses
            initializeAccordionEvents(weaknessesContainer);
        } else {
            console.warn('No weaknesses data found');
            weaknessesContainer.innerHTML = `
                <div class="accordion-item">
                    <div class="accordion-header">
                        <span>No weaknesses listed</span>
                        <i class="fas fa-chevron-down"></i>
                    </div>
                    <div class="accordion-content">
                        <p>No weakness data is currently available for this tank.</p>
                    </div>
                </div>
            `;
        }
    } else {
        console.warn('Weaknesses container not found with selector: .weaknesses-container .weaknesses-accordion');
    }
}

// Helper function to create an accordion item
function createAccordionItem(title, description, index) {
    const item = document.createElement('div');
    item.className = 'accordion-item';
    item.dataset.index = index;

    item.innerHTML = `
        <div class="accordion-header">
            <span>${title}</span>
            <i class="fas fa-chevron-down"></i>
        </div>
        <div class="accordion-content">
            <p>${description}</p>
        </div>
    `;

    return item;
}

// Function to initialize accordion events for a container
function initializeAccordionEvents(container) {
    if (!container) return;

    const items = container.querySelectorAll('.accordion-item');
    items.forEach(item => {
        const header = item.querySelector('.accordion-header');
        if (header) {
            // Remove existing event listeners by cloning and replacing
            const newHeader = header.cloneNode(true);
            header.parentNode.replaceChild(newHeader, header);

            newHeader.addEventListener('click', function(e) {
                const parentItem = this.closest('.accordion-item');
                if (!parentItem) return;

                const isActive = parentItem.classList.contains('active');

                // Close all other items in this accordion
                const accordion = parentItem.closest('.strengths-accordion') || parentItem.closest('.weaknesses-accordion');
                if (accordion) {
                    accordion.querySelectorAll('.accordion-item').forEach(otherItem => {
                        if (otherItem !== parentItem) {
                            otherItem.classList.remove('active');
                        }
                    });
                }

                // Toggle current item
                if (!isActive) {
                    parentItem.classList.add('active');
                } else {
                    parentItem.classList.remove('active');
                }
            });
        }
    });
}

// Function to populate tank summary
function populateTankSummary(summaryData) {
    console.log('Populating tank summary:', summaryData);

    const summarySection = document.getElementById('summary');
    if (!summarySection) {
        console.warn('Summary section not found with ID: summary');
        return;
    }

    // Get the container for summary paragraphs
    const summaryContainer = summarySection.parentElement;
    if (!summaryContainer) {
        console.warn('Summary container not found');
        return;
    }

    // Remove existing summary paragraphs (keep the h2 and action buttons)
    const existingParagraphs = summaryContainer.querySelectorAll('p.text-center');
    existingParagraphs.forEach(p => {
        if (p.closest('.action-buttons') === null) {
            p.remove();
        }
    });

    // Find the action buttons
    const actionButtons = summaryContainer.querySelector('.action-buttons');

    // Insert new summary paragraphs before the action buttons
    if (Array.isArray(summaryData)) {
        console.log('Adding summary paragraphs:', summaryData.length);
        summaryData.forEach((paragraph, index) => {
            const p = document.createElement('p');
            p.className = 'mb-4 text-center';
            p.textContent = paragraph;

            if (actionButtons) {
                summaryContainer.insertBefore(p, actionButtons);
            } else {
                summaryContainer.appendChild(p);
            }
        });
    } else if (typeof summaryData === 'string') {
        const p = document.createElement('p');
        p.className = 'mb-4 text-center';
        p.textContent = summaryData;

        if (actionButtons) {
            summaryContainer.insertBefore(p, actionButtons);
        } else {
            summaryContainer.appendChild(p);
        }
    } else {
        console.warn('Summary data is not an array or string:', summaryData);
    }
}

// Function to update tank description meta
function updateTankDescription(description) {
    // Update meta description if needed
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
        metaDesc.content = description;
    }

    // Update OG description
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) {
        ogDesc.content = description;
    }

    // Update Twitter description
    const twitterDesc = document.querySelector('meta[name="twitter:description"]');
    if (twitterDesc) {
        twitterDesc.content = description;
    }
}

// Function to show placeholder content if details can't be loaded
function showDetailsPlaceholders() {
    console.log('Showing details placeholders');

    // Show placeholder for strengths
    const strengthsContainer = document.querySelector('.strengths-container .strengths-accordion');
    if (strengthsContainer) {
        strengthsContainer.innerHTML = `
            <div class="accordion-item active">
                <div class="accordion-header">
                    <span>Strengths Unavailable</span>
                    <i class="fas fa-chevron-down"></i>
                </div>
                <div class="accordion-content">
                    <p>Unable to load strengths data. Please check back later.</p>
                </div>
            </div>
        `;
    }

    // Show placeholder for weaknesses
    const weaknessesContainer = document.querySelector('.weaknesses-container .weaknesses-accordion');
    if (weaknessesContainer) {
        weaknessesContainer.innerHTML = `
            <div class="accordion-item active">
                <div class="accordion-header">
                    <span>Weaknesses Unavailable</span>
                    <i class="fas fa-chevron-down"></i>
                </div>
                <div class="accordion-content">
                    <p>Unable to load weaknesses data. Please check back later.</p>
                </div>
            </div>
        `;
    }

    // Show placeholder for summary
    const summarySection = document.getElementById('summary');
    if (summarySection) {
        const summaryContainer = summarySection.parentElement;
        const existingParagraphs = summaryContainer.querySelectorAll('p.text-center');
        existingParagraphs.forEach(p => {
            if (p.closest('.action-buttons') === null) {
                p.remove();
            }
        });

        const actionButtons = summaryContainer.querySelector('.action-buttons');
        const placeholder = document.createElement('p');
        placeholder.className = 'mb-4 text-center';
        placeholder.textContent = 'Unable to load tank summary. Please check back later.';

        if (actionButtons) {
            summaryContainer.insertBefore(placeholder, actionButtons);
        } else {
            summaryContainer.appendChild(placeholder);
        }
    }
}

// ============= END DETAILS FUNCTIONS =============

// Missions
async function fetchAndPopulateMissions(missionsUrl, tankName, tankSlug) {
    const missionsContainer = document.querySelector('.missions-container');
    if (!missionsContainer) {
        console.warn('Missions container not found');
        return;
    }

    try {
        const response = await fetch(missionsUrl);
        const missionsData = await response.json();

        // Find the mission pool for this tank
        let tankMissions = null;
        let poolKey = null;

        // Try exact match with tank name first
        if (missionsData.pools && missionsData.pools[tankName]) {
            tankMissions = missionsData.pools[tankName];
            poolKey = tankName;
        }
        // Try slug-based match
        else if (missionsData.pools) {
            // Try to match by slug (common pattern)
            const slugVariants = [
                tankSlug,
                tankSlug.replace(/-/g, ' '),
                tankSlug.toUpperCase(),
                tankSlug.replace(/-/g, '_').toUpperCase(),
            ];

            for (const variant of slugVariants) {
                if (missionsData.pools[variant]) {
                    tankMissions = missionsData.pools[variant];
                    poolKey = variant;
                    break;
                }
            }
        }

        // If still not found, try partial match
        if (!tankMissions && missionsData.pools) {
            const keys = Object.keys(missionsData.pools);
            for (const key of keys) {
                if (key.toLowerCase().includes(tankName.toLowerCase()) ||
                    tankName.toLowerCase().includes(key.toLowerCase())) {
                    tankMissions = missionsData.pools[key];
                    poolKey = key;
                    break;
                }
            }
        }

        if (!tankMissions || !tankMissions.missions || tankMissions.missions.length === 0) {
            showMissionsPlaceholder('No missions available for this tank yet.');
            return;
        }

        // Populate missions
        populateMissions(tankMissions.missions);

    } catch (error) {
        console.error('Error fetching missions data:', error);
        showMissionsPlaceholder('Unable to load missions. Please try again later.');
    }
}

function populateMissions(missions) {
    const container = document.querySelector('.missions-container');
    if (!container) return;

    // Clear existing content
    container.innerHTML = '';

    // Sort missions
    const sortedMissions = [...missions].sort((a, b) => {
        // "Always" missions always come first
        const aIsAlways = (a.initialWeight || '').toLowerCase() === 'always';
        const bIsAlways = (b.initialWeight || '').toLowerCase() === 'always';

        if (aIsAlways && !bIsAlways) return -1;
        if (!aIsAlways && bIsAlways) return 1;

        // Enabled first
        if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;

        // Normalize weight strings to handle case insensitivity
        const normalizeWeight = (weight) => {
            if (!weight) return 'unknown';
            const lower = weight.toLowerCase();
            if (lower === 'always') return 'always';
            if (lower === 'high') return 'high';
            if (lower === 'medium') return 'medium';
            if (lower === 'low') return 'low';
            return 'unknown';
        };

        const weightOrder = { 'always': 0, 'high': 1, 'medium': 2, 'low': 3, 'unknown': 4 };
        const aWeight = weightOrder[normalizeWeight(a.initialWeight)] ?? 4;
        const bWeight = weightOrder[normalizeWeight(b.initialWeight)] ?? 4;

        return aWeight - bWeight;
    });

    sortedMissions.forEach((mission, index) => {
        const card = createMissionCard(mission, index);
        container.appendChild(card);
    });
}

function createMissionCard(mission, index) {
    const card = document.createElement('div');
    card.className = `mission-card ${mission.enabled ? 'enabled' : 'disabled'}`;
    card.dataset.missionIndex = index;
    card.dataset.enabled = mission.enabled;

    // Get reward display
    const rewardDisplay = mission.rewards && mission.rewards.length > 0
        ? mission.rewards.map(r => createRewardHTML(r)).join('')
        : '<span style="color: var(--text-secondary); font-size: 0.9rem;">No rewards</span>';

    // Get weight badge class and display text
    const weightClass = (mission.initialWeight || '').toLowerCase();
    const weightDisplayMap = {
        'always': 'Beginner Mission',
        'high': 'High Chance',
        'medium': 'Medium Chance',
        'low': 'Low Chance'
    };
    const weightDisplay = weightDisplayMap[weightClass] || mission.initialWeight || 'Unknown';

    card.innerHTML = `
        <div class="mission-card-header">
            <div class="mission-card-header-left">
                <span class="mission-status-badge ${mission.enabled ? 'active' : 'inactive'}">
                    <i class="fas ${mission.enabled ? 'fa-check-circle' : 'fa-circle'}"></i>
                    ${mission.enabled ? 'Active' : 'Inactive'}
                </span>
                <span class="mission-weight-badge ${weightClass}">
                    <i class="fas ${weightClass === 'always' ? 'fa-star' : 'fa-weight-scale'}"></i>
                    ${weightDisplay}
                </span>
                <span class="mission-title">${mission.title?.message || mission.title || 'Untitled Mission'}</span>
            </div>
            <div class="mission-card-header-right">
                <span class="missions-reward-preview" style="font-size: 0.8rem; color: var(--text-secondary);">
                    ${mission.rewards && mission.rewards.length > 0 ? mission.rewards.map(r => `${r.amount} ${r.code}`).join(', ') : 'No rewards'}
                </span>
            </div>
        </div>
    `;

    return card;
}

function createRewardHTML(reward) {
    return `
        <div class="mission-reward-item">
            <span class="reward-amount">${reward.amount || 0}</span>
            <span class="reward-code">${reward.code || 'Unknown'}</span>
            ${reward.type ? `<span class="reward-type">${reward.type}</span>` : ''}
        </div>
    `;
}

function showMissionsPlaceholder(message) {
    const container = document.querySelector('.missions-container');
    if (!container) return;

    container.innerHTML = `
        <div class="missions-placeholder">
            <i class="fas fa-tasks"></i>
            <h4>No Missions Available</h4>
            <p>${message || 'This tank does not have any missions listed yet.'}</p>
        </div>
    `;
}

function initializeMissionsFilter() {
    const filterButtons = document.querySelectorAll('.missions-filter-btn');
    if (!filterButtons.length) return;

    filterButtons.forEach(button => {
        button.addEventListener('click', function() {
            // Remove active class from all buttons
            filterButtons.forEach(btn => btn.classList.remove('active'));
            // Add active class to clicked button
            this.classList.add('active');

            const filter = this.dataset.filter;
            const missionCards = document.querySelectorAll('.mission-card');

            missionCards.forEach(card => {
                if (filter === 'all') {
                    card.style.display = '';
                } else if (filter === 'active') {
                    card.style.display = card.dataset.enabled === 'true' ? '' : 'none';
                } else if (filter === 'inactive') {
                    card.style.display = card.dataset.enabled === 'false' ? '' : 'none';
                }
            });
        });
    });
}

async function fetchAndPopulateAbilities(abilitiesUrl, tankId) {
    try {
        const abilitiesResponse = await fetch(abilitiesUrl);
        const abilitiesData = await abilitiesResponse.json();

        if (abilitiesData) {
            populateAbilities(abilitiesData);
            initializeAbilityModals();
        }
    } catch (error) {
        console.error('Error fetching abilities data:', error);
    }
}

function populateAbilities(abilitiesData) {
    const abilitiesContainer = document.getElementById('abilities-container');
    if (!abilitiesContainer) return;

    // Clear existing content
    abilitiesContainer.innerHTML = '';

    // Create cards for each ability type
    if (abilitiesData.roleAbilities && abilitiesData.roleAbilities.length > 0) {
        abilitiesData.roleAbilities.forEach(ability => {
            abilitiesContainer.appendChild(createAbilityCard(ability, 'Role Ability'));
        });
    }

    if (abilitiesData.agentAbility && abilitiesData.agentAbility.length > 0) {
        abilitiesData.agentAbility.forEach(ability => {
            abilitiesContainer.appendChild(createAbilityCard(ability, 'Agent Ability'));
        });
    }

    if (abilitiesData.agentTrait && abilitiesData.agentTrait.length > 0) {
        abilitiesData.agentTrait.forEach(ability => {
            abilitiesContainer.appendChild(createAbilityCard(ability, 'Agent Trait'));
        });
    }

    if (abilitiesData.primaryAttack && abilitiesData.primaryAttack.length > 0) {
        abilitiesData.primaryAttack.forEach(ability => {
            abilitiesContainer.appendChild(createAbilityCard(ability, 'Primary Attack'));
        });
    }

    if (abilitiesData.tankAbilities && abilitiesData.tankAbilities.length > 0) {
        abilitiesData.tankAbilities.forEach(ability => {
            abilitiesContainer.appendChild(createAbilityCard(ability, 'Tank Ability'));
        });
    }
}

function createAbilityCard(ability, type) {
    const abilityCard = document.createElement('div');
    abilityCard.className = 'ability-card';
    abilityCard.dataset.abilityName = ability.name;

    abilityCard.innerHTML = `
        <div class="ability-image">
            <img src="${ability.icon}" alt="${ability.name}" loading="lazy">
        </div>
        <div class="ability-info">
            <h3>${ability.name}</h3>
            <p>${type}</p>
        </div>
    `;

    return abilityCard;
}

function initializeAbilityModals() {
    // Create modal elements if they don't exist
    if (!document.getElementById('abilityModal')) {
        const abilityModal = document.createElement('div');
        abilityModal.className = 'ability-modal';
        abilityModal.id = 'abilityModal';
        abilityModal.innerHTML = `
            <button class="ability-modal-close" id="abilityModalClose">
                <i class="fas fa-times"></i>
            </button>
            <div class="ability-modal-content">
                <div class="ability-modal-header">
                    <div class="ability-modal-title">
                        <h2 id="abilityModalName"></h2>
                        <p id="abilityModalType"></p>
                    </div>
                </div>
                <div class="ability-modal-video" id="abilityModalVideo"></div>
                <div class="ability-modal-description" id="abilityModalDescription"></div>
            </div>
        `;

        const abilityModalOverlay = document.createElement('div');
        abilityModalOverlay.className = 'ability-modal-overlay';
        abilityModalOverlay.id = 'abilityModalOverlay';

        document.body.appendChild(abilityModalOverlay);
        document.body.appendChild(abilityModal);
    }

    // Set up click handlers for all ability cards
    document.querySelectorAll('.ability-card').forEach(card => {
        card.addEventListener('click', function() {
            const abilityName = this.dataset.abilityName;
            const tankIdMeta = document.querySelector('meta[name="tank-id"]');
            const tankId = tankIdMeta ? tankIdMeta.content : null;

            if (!tankId) {
                console.error('No tank ID found');
                return;
            }

            // Find the tank data to get abilities URL
            fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/tanks.json')
                .then(response => response.json())
                .then(tanksData => {
                    const tank = tanksData.find(t => t.id.toString() === tankId.toString());
                    if (!tank || !tank.abilities) {
                        console.error('Tank or abilities URL not found');
                        return;
                    }

                    // Fetch the abilities data
                    return fetch(tank.abilities);
                })
                .then(response => response.json())
                .then(abilitiesData => {
                    // Find the clicked ability in any of the categories
                    let ability = null;
                    let abilityType = '';

                    // Check role abilities first
                    if (abilitiesData.roleAbilities) {
                        const found = abilitiesData.roleAbilities.find(a => a.name === abilityName);
                        if (found) {
                            ability = found;
                            abilityType = 'Role Ability';
                        }
                    }

                    // Check agent abilities
                    if (!ability && abilitiesData.agentAbility) {
                        const found = abilitiesData.agentAbility.find(a => a.name === abilityName);
                        if (found) {
                            ability = found;
                            abilityType = 'Agent Ability';
                        }
                    }

                    // Check agent trait
                    if (!ability && abilitiesData.agentTrait) {
                        const found = abilitiesData.agentTrait.find(a => a.name === abilityName);
                        if (found) {
                            ability = found;
                            abilityType = 'Agent Trait';
                        }
                    }

                    // Check primary attacks
                    if (!ability && abilitiesData.primaryAttack) {
                        const found = abilitiesData.primaryAttack.find(a => a.name === abilityName);
                        if (found) {
                            ability = found;
                            abilityType = 'Primary Attack';
                        }
                    }

                    // Check tank abilities
                    if (!ability && abilitiesData.tankAbilities) {
                        const found = abilitiesData.tankAbilities.find(a => a.name === abilityName);
                        if (found) {
                            ability = found;
                            abilityType = 'Tank Ability';
                        }
                    }

                    if (!ability) {
                        console.error('Ability not found:', abilityName);
                        return;
                    }

                    // Populate modal
                    document.getElementById('abilityModalName').textContent = ability.name;
                    document.getElementById('abilityModalType').textContent = abilityType;
                    document.getElementById('abilityModalDescription').textContent = ability.description;

                    // Set up video if available
                    const videoContainer = document.getElementById('abilityModalVideo');
                    videoContainer.innerHTML = '';

                    if (ability.video) {
                        if (ability.video.includes('youtube') || ability.video.includes('youtu.be')) {
                            // YouTube video
                            let videoId = '';
                            if (ability.video.includes('v=')) {
                                videoId = ability.video.split('v=')[1].split('&')[0];
                            } else if (ability.video.includes('youtu.be/')) {
                                videoId = ability.video.split('youtu.be/')[1].split('?')[0];
                            }

                            if (videoId) {
                                const iframe = document.createElement('iframe');
                                iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}`;
                                iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
                                iframe.allowFullscreen = true;
                                videoContainer.appendChild(iframe);
                            }
                        } else {
                            // Direct video file
                            const video = document.createElement('video');
                            video.src = ability.video;
                            video.controls = true;
                            video.autoplay = true;
                            video.muted = true;
                            video.style.width = '100%';
                            videoContainer.appendChild(video);
                        }
                    } else {
                        videoContainer.innerHTML = '<p class="text-center">No video available for this ability</p>';
                    }

                    // Show modal
                    document.getElementById('abilityModal').classList.add('active');
                    document.getElementById('abilityModalOverlay').classList.add('active');
                    document.body.style.overflow = 'hidden';
                })
                .catch(error => {
                    console.error('Error loading ability data:', error);
                });
        });
    });

    // Close modal handlers
    const closeModal = () => {
        document.getElementById('abilityModal').classList.remove('active');
        document.getElementById('abilityModalOverlay').classList.remove('active');
        document.body.style.overflow = '';

        // Pause any videos when closing
        const videos = document.getElementById('abilityModal').querySelectorAll('video, iframe');
        videos.forEach(video => {
            if (video.tagName === 'VIDEO') {
                video.pause();
            } else if (video.tagName === 'IFRAME') {
                video.src = video.src; // Reset to stop YouTube videos
            }
        });
    };

    document.getElementById('abilityModalOverlay').addEventListener('click', closeModal);
    document.getElementById('abilityModalClose').addEventListener('click', closeModal);

    // Close with ESC key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && document.getElementById('abilityModal').classList.contains('active')) {
            closeModal();
        }
    });
}

async function fetchAndPopulateStockData(stockUrl, tankId, tankSlug) {
    try {
        const stockResponse = await fetch(stockUrl);
        const stockData = await stockResponse.json();

        console.log('Stock data loaded:', stockData);

        // Try different ways to find the tank stats
        let tankStats;

        // Try by exact ID match first
        if (stockData[tankId]) {
            tankStats = stockData[tankId];
        }
        // Try by slug if ID didn't work
        else if (tankSlug && stockData[tankSlug]) {
            tankStats = stockData[tankSlug];
        }
        // Try case-insensitive ID match
        else {
            const tankKey = Object.keys(stockData).find(key =>
                key.toLowerCase() === tankId.toString().toLowerCase() ||
                (tankSlug && key.toLowerCase() === tankSlug.toLowerCase())
            );

            if (tankKey) {
                tankStats = stockData[tankKey];
            }
        }

        if (tankStats) {
            console.log('Found tank stats:', tankStats);
            populateTankStats(tankStats);

            // Calculate and display GSS scores
            calculateAndDisplayGSS(tankStats, tankId);
        } else {
            console.error('No stats found for tank:', {
                id: tankId,
                slug: tankSlug,
                availableKeys: Object.keys(stockData)
            });
        }
    } catch (error) {
        console.error('Error fetching stock data:', error);
    }
}

async function calculateAndDisplayGSS(currentTankStats, currentTankId) {
    try {
        // First fetch all tanks data
        const tanksResponse = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/tanks.json');
        const tanksData = await tanksResponse.json();

        // Then fetch all stock data for comparison
        const allStockData = {};
        const stockPromises = tanksData.map(async tank => {
            try {
                const response = await fetch(tank.stock);
                const data = await response.json();
                // Try different ways to get the stats for this tank
                const tankStats = data[tank.id] || data[tank.slug] || Object.values(data)[0];
                if (tankStats) {
                    allStockData[tank.id] = tankStats;
                }
            } catch (error) {
                console.error(`Error fetching stock data for tank ${tank.id}:`, error);
            }
        });

        await Promise.all(stockPromises);

        // Filter out unreleased tanks (all stats = 0)
        const validTanks = {};
        for (const [tankId, stats] of Object.entries(allStockData)) {
            if (!isUnreleasedTank(stats)) {
                validTanks[tankId] = stats;
            }
        }

        // If no valid tanks to compare with, set all scores to 0
        if (Object.keys(validTanks).length === 0) {
            updateGSSScores({
                FIREPOWER: 0,
                SURVIVABILITY: 0,
                MOBILITY: 0,
                RECON: 0,
                UTILITY: 0
            });
            return;
        }

        // Calculate GSS for each category
        const gssScores = {
            FIREPOWER: calculateCategoryGSS(currentTankStats.FIREPOWER, validTanks, 'FIREPOWER'),
            SURVIVABILITY: calculateCategoryGSS(currentTankStats.SURVIVABILITY, validTanks, 'SURVIVABILITY'),
            MOBILITY: calculateCategoryGSS(currentTankStats.MOBILITY, validTanks, 'MOBILITY'),
            RECON: calculateCategoryGSS(currentTankStats.RECON, validTanks, 'RECON'),
            UTILITY: calculateCategoryGSS(currentTankStats.UTILITY, validTanks, 'UTILITY')
        };

        // Update the GSS scores in the UI
        updateGSSScores(gssScores);

    } catch (error) {
        console.error('Error calculating GSS:', error);
        // Set all scores to 0 if there's an error
        updateGSSScores({
            FIREPOWER: 0,
            SURVIVABILITY: 0,
            MOBILITY: 0,
            RECON: 0,
            UTILITY: 0
        });
    }
}

function isUnreleasedTank(stats) {
    // Check if all stats are 0 (unreleased tank)
    if (!stats) return true;

    for (const category in stats) {
        for (const stat in stats[category]) {
            const value = parseFloat(stats[category][stat]);
            if (value !== 0 && !isNaN(value)) {
                return false;
            }
        }
    }
    return true;
}

function calculateCategoryGSS(currentCategoryStats, allTanksStats, categoryName) {
    if (!currentCategoryStats) return 0;

    // Collect all values for each stat in this category across all tanks
    const statValues = {};

    // Initialize statValues with current tank's stats
    for (const stat in currentCategoryStats) {
        statValues[stat] = [];
    }

    // Add stats from all other tanks
    for (const tankId in allTanksStats) {
        const tankStats = allTanksStats[tankId];
        if (tankStats && tankStats[categoryName]) {
            for (const stat in currentCategoryStats) {
                if (tankStats[categoryName][stat] !== undefined) {
                    const value = parseFloat(tankStats[categoryName][stat]);
                    if (!isNaN(value)) {
                        statValues[stat].push(value);
                    }
                }
            }
        }
    }

    // Calculate normalized scores for each stat (0-1000)
    const normalizedScores = {};
    for (const stat in statValues) {
        const values = statValues[stat];
        if (values.length === 0) continue;

        const currentValue = parseFloat(currentCategoryStats[stat]);
        if (isNaN(currentValue)) continue;

        const min = Math.min(...values);
        const max = Math.max(...values);

        // Handle case where all values are the same
        if (min === max) {
            normalizedScores[stat] = 500; // Average score if all values are equal
        } else {
            // Calculate normalized score (0-1000)
            normalizedScores[stat] = Math.round(((currentValue - min) / (max - min)) * 1000);
            // Ensure score is within bounds
            normalizedScores[stat] = Math.max(0, Math.min(1000, normalizedScores[stat]));
        }
    }

    // Calculate average score for the category
    const statCount = Object.keys(normalizedScores).length;
    if (statCount === 0) return 0;

    const sum = Object.values(normalizedScores).reduce((a, b) => a + b, 0);
    return Math.round(sum / statCount);
}

function updateGSSScores(gssScores) {
    // Get all stat categories in the DOM
    const statCategories = document.querySelectorAll('.stats-category');

    statCategories.forEach(category => {
        const header = category.querySelector('h3');
        if (!header) return;

        const categoryName = header.textContent.trim().toUpperCase();
        const scoreElement = category.querySelector('.score');

        if (scoreElement && gssScores[categoryName] !== undefined) {
            const score = gssScores[categoryName];
            scoreElement.textContent = score;

            // Add color coding based on score (not implemented)
            if (score >= 750) {
                scoreElement.style.color = '#e0e0e0'; // Green for high scores
            } else if (score >= 500) {
                scoreElement.style.color = '#e0e0e0'; // Yellow for medium-high scores
            } else if (score >= 250) {
                scoreElement.style.color = '#e0e0e0'; // Orange for medium-low scores
            } else {
                scoreElement.style.color = '#e0e0e0'; // Red for low scores
            }
        }
    });
}

async function fetchAndPopulateBuilds(buildsUrl, tankId) {
    const buildsContainer = document.getElementById('builds-container');
    const viewAllButton = document.querySelector('.action-buttons .btn-accent:first-child');

    try {
        const buildsResponse = await fetch(buildsUrl);
        const buildsData = await buildsResponse.json();

        // Filter builds to only include those with buildFeatured: true
        const featuredBuilds = buildsData.buildList.filter(build => build.buildFeatured === true);

        // If there are featured builds, show them (max 3, sorted by date)
        if (featuredBuilds.length > 0) {
            // Sort builds by date (newest first)
            featuredBuilds.sort((a, b) => {
                const dateA = new Date(a.buildDate.split('-').reverse().join('-'));
                const dateB = new Date(b.buildDate.split('-').reverse().join('-'));
                return dateB - dateA;
            });

            // Show only the latest 3 featured builds
            const buildsToShow = featuredBuilds.slice(0, 3);
            populateBuilds(buildsToShow);

            if (viewAllButton) viewAllButton.style.display = 'inline-block';
        } else {
            // No featured builds available, show placeholder
            showBuildsPlaceholder();
            if (viewAllButton) viewAllButton.style.display = 'none';
        }
    } catch (error) {
        console.error('Error fetching builds data:', error);
        showBuildsPlaceholder();
        if (viewAllButton) viewAllButton.style.display = 'none';
    }
}

function populateBuilds(builds) {
    const buildsContainer = document.getElementById('builds-container');
    if (!buildsContainer) {
        console.error('Builds container not found');
        return;
    }

    // Clear existing content
    buildsContainer.innerHTML = '';

    // Create build cards for each build
    builds.forEach(build => {
        const buildCard = document.createElement('div');
        buildCard.className = 'build-card';
        buildCard.innerHTML = `
            <div class="build-header">
                ${build.buildName}
            </div>
            <div class="build-content">
                <div class="build-section">
                    <div class="build-section-title">
                        <i class="fas fa-puzzle-piece"></i>
                        <span>Modules</span>
                    </div>
                    <div class="build-items modules-items">
                        ${build.modules.map(module => `
                            <div class="build-item">
                                <img src="${module.moduleIcon && module.moduleIcon.trim() !== '' ? module.moduleIcon : 'https://cdn7.heatlabs.net/upgrades/upgrade-placeholder.webp'}" alt="${module.moduleName}">
                                <div class="build-item-tooltip">
                                    <div class="build-item-name">${module.moduleName}</div>
                                    <div class="build-item-description">${module.moduleDescription}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <div class="build-section">
                    <div class="build-section-title">
                        <i class="fas fa-star"></i>
                        <span>Perks</span>
                    </div>
                    <div class="build-items perk-items">
                        ${build.perks.map(perk => `
                            <div class="build-item">
                                <img src="${perk.perkIcon && perk.perkIcon.trim() !== '' ? perk.perkIcon : 'https://cdn7.heatlabs.net/upgrades/upgrade-placeholder.webp'}" alt="${perk.perkName}">
                                <div class="build-item-tooltip">
                                    <div class="build-item-name">${perk.perkName}</div>
                                    <div class="build-item-description">${perk.perkDescription}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <div class="build-section">
                    <div class="build-section-title">
                        <i class="fas fa-toolbox"></i>
                        <span>Equipment</span>
                    </div>
                    <div class="build-items equipment-items">
                        ${build.equipments.map(equipment => `
                            <div class="build-item">
                                <img src="${equipment.equipmentIcon && equipment.equipmentIcon.trim() !== '' ? equipment.equipmentIcon : 'https://cdn7.heatlabs.net/upgrades/upgrade-placeholder.webp'}" alt="${equipment.equipmentName}">
                                <div class="build-item-tooltip">
                                    <div class="build-item-name">${equipment.equipmentName}</div>
                                    <div class="build-item-description">${equipment.equipmentDescription}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        buildsContainer.appendChild(buildCard);
    });

    // Adjust tooltip positions after DOM update
    setTimeout(adjustTooltipPosition, 0);
}

function showBuildsPlaceholder() {
    const buildsContainer = document.getElementById('builds-container');
    if (!buildsContainer) return;

    buildsContainer.innerHTML = `
        <div class="builds-placeholder">
            <div class="placeholder-content">
                <i class="fas fa-tools"></i>
                <h3>Builds Coming Soon</h3>
                <p>We're currently collecting and analyzing the best builds for this tank. Check back soon or contribute your own build!</p>
                <a href="../../../resources/contact-us#main" class="btn-accent">
                    <i></i> Submit Your Build
                </a>
            </div>
        </div>
    `;
}

function adjustTooltipPosition() {
    document.querySelectorAll('.build-item').forEach(item => {
        const tooltip = item.querySelector('.build-item-tooltip');
        if (!tooltip) return;

        item.addEventListener('mouseenter', function() {
            // Make tooltip visible temporarily for measurements
            tooltip.style.visibility = 'visible';
            tooltip.style.opacity = '1';

            const tooltipRect = tooltip.getBoundingClientRect();
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;
            const itemRect = item.getBoundingClientRect();

            // Reset positioning
            tooltip.style.left = '50%';
            tooltip.style.right = 'auto';
            tooltip.style.bottom = 'calc(100% + 10px)';
            tooltip.style.top = 'auto';
            tooltip.style.transform = 'translateX(-50%)';

            // Check right edge overflow
            if (tooltipRect.right > viewportWidth) {
                tooltip.style.left = 'auto';
                tooltip.style.right = '0';
                tooltip.style.transform = 'none';
            }

            // Check left edge overflow
            if (tooltipRect.left < 0) {
                tooltip.style.left = '0';
                tooltip.style.right = 'auto';
                tooltip.style.transform = 'none';
            }

            // Check if tooltip would go above viewport
            if (tooltipRect.top < 0) {
                tooltip.style.bottom = 'auto';
                tooltip.style.top = 'calc(100% + 10px)';
                tooltip.style.transform = 'translateX(-50%)';

                // Adjust arrow position
                const arrow = tooltip.querySelector(':after') || document.createElement('div');
                arrow.style.content = '';
                arrow.style.position = 'absolute';
                arrow.style.bottom = '100%';
                arrow.style.left = '50%';
                arrow.style.transform = 'translateX(-50%)';
                arrow.style.borderWidth = '8px';
                arrow.style.borderStyle = 'solid';
                arrow.style.borderColor = 'transparent transparent var(--card-bg) transparent';
            }
        });

        item.addEventListener('mouseleave', function() {
            // Reset tooltip visibility
            tooltip.style.visibility = '';
            tooltip.style.opacity = '';
        });
    });
}

async function fetchAndPopulateAgents(agentsUrl, tankId, tank) {
    try {
        const agentsResponse = await fetch(agentsUrl);
        const agentsData = await agentsResponse.json();

        if (agentsData && agentsData.agents && agentsData.agents.length > 0) {
            populateAgents(agentsData.agents);

            // Update agent display in the tank header meta section
            updateAgentDisplayInHeader(agentsData.agents, tank);

            // Reinitialize agent modals after populating agents
            initializeAgentModals();
        } else {
            console.warn('No agents data found in:', agentsUrl);
        }
    } catch (error) {
        console.error('Error fetching agents data:', error);
    }
}

// New function to update agent display in the tank header
function updateAgentDisplayInHeader(agents, tank) {
    const tankMeta = document.querySelector('.tank-hero-header .tank-meta');
    if (!tankMeta) return;

    // Find the existing agents span or create a new one
    let agentsSpan = tankMeta.querySelector('.tank-agents-display');
    if (!agentsSpan) {
        agentsSpan = document.createElement('span');
        agentsSpan.className = 'tank-agents-display';

        // Insert before the views counter if it exists, otherwise append
        const viewsCounter = tankMeta.querySelector('.map-views-counter');
        if (viewsCounter) {
            tankMeta.insertBefore(agentsSpan, viewsCounter);
        } else {
            tankMeta.appendChild(agentsSpan);
        }
    }

    // Get agent names from the agents array
    const agentNames = agents.map(agent => agent.name);

    // Build the agent display HTML
    let agentHTML = `<i class="fas fa-user"></i> `;

    if (agentNames.length === 0) {
        agentHTML += 'Unknown';
    } else if (agentNames.length === 1) {
        agentHTML += agentNames[0];
    } else if (agentNames.length === 2) {
        agentHTML += `${agentNames[0]}, ${agentNames[1]}`;
    } else {
        agentHTML += `${agentNames[0]}, ${agentNames[1]} +${agentNames.length - 2}`;
    }

    agentsSpan.innerHTML = agentHTML;
}

function populateAgents(agents) {
    // Look for the container by its ID instead of using the adjacent selector
    const agentsContainer = document.getElementById('agents-container');
    if (!agentsContainer) {
        console.error('Agents container not found');
        return;
    }

    // Clear existing content
    agentsContainer.innerHTML = '';

    // Create agent cards for each agent
    agents.forEach(agent => {
        const agentCard = document.createElement('div');
        agentCard.className = 'agent-card';

        agentCard.innerHTML = `
            <div class="agent-image">
                <img src="${agent.image}" alt="${agent.name}">
            </div>
            <div class="agent-info">
                <h3>${agent.name}</h3>
                <p class="agent-specialty">${agent.specialty}</p>
                <p class="agent-description">${agent.description}</p>
            </div>
        `;

        agentsContainer.appendChild(agentCard);
    });
}

function updateTankPageElements(tank) {
    // Update page title and meta tags
    document.title = `${tank.name} - HEAT Labs`;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = `HEAT Labs - ${tank.name}`;
    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.content = `HEAT Labs - ${tank.name}`;

    // Update tank hero header information
    const tankHeroHeader = document.querySelector('.tank-hero-header');
    if (tankHeroHeader) {
        const tankMeta = tankHeroHeader.querySelector('.tank-meta');

        if (tankMeta) {
            // Clear the meta container but keep the structure
            tankMeta.innerHTML = '';

            // Type Badge
            const typeSpan = document.createElement('span');
            typeSpan.className = 'tank-type-badge';
            typeSpan.textContent = tank.type !== "Unknown" ? tank.type : 'Unknown';
            tankMeta.appendChild(typeSpan);

            // Credit Badge
            const creditInfo = getCreditBadge(tank.credits);
            const creditSpan = document.createElement('span');
            creditSpan.className = `tank-credit-badge ${creditInfo.className}`;
            creditSpan.innerHTML = `<i class="fas ${creditInfo.icon}"></i> ${creditInfo.display}`;
            tankMeta.appendChild(creditSpan);

            // Nation
            const nationSpan = document.createElement('span');
            nationSpan.innerHTML = `<i class="fas fa-flag mr-1"></i> ${tank.nation}`;
            tankMeta.appendChild(nationSpan);
        }

        const tankTitle = tankHeroHeader.querySelector('.tank-hero-title');
        if (tankTitle) {
            tankTitle.textContent = tank.name;
        }
    }

    // Update the tank image in the Core Details tab
    const tankImageContainer = document.querySelector('.tank-image img');
    if (tankImageContainer && tank.main) {
        tankImageContainer.src = tank.main;
        tankImageContainer.alt = `${tank.name} Tank Image`;
    }
}

function initializeAgentModals() {
    // Agent modal elements
    const agentModal = document.getElementById('agentModal');
    const agentModalOverlay = document.getElementById('agentModalOverlay');
    const agentModalClose = document.getElementById('agentModalClose');
    const agentModalImage = document.getElementById('agentModalImage');
    const agentModalName = document.getElementById('agentModalName');
    const agentModalSpecialty = document.getElementById('agentModalSpecialty');
    const agentModalDescription = document.getElementById('agentModalDescription');
    const agentModalStory = document.getElementById('agentModalStory');
    const agentModalTanksContainer = document.getElementById('agentModalTanksContainer');

    // Set up click handlers for all agent cards
    document.querySelectorAll('.agent-card').forEach(card => {
        card.addEventListener('click', async function() {
            const agentName = this.querySelector('h3').textContent;

            // Get the tank ID from meta tag to fetch the correct agents.json
            const tankIdMeta = document.querySelector('meta[name="tank-id"]');
            const tankId = tankIdMeta ? tankIdMeta.content : null;

            if (!tankId) {
                console.error('No tank ID found');
                return;
            }

            try {
                // First get the tank data to find the agents URL
                const tanksResponse = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/tanks.json');
                const tanksData = await tanksResponse.json();
                const tank = tanksData.find(t => t.id.toString() === tankId.toString());

                if (!tank || !tank.agents) {
                    console.error('Tank or agents URL not found');
                    return;
                }

                // Fetch the agents data
                const agentsResponse = await fetch(tank.agents);
                const agentsData = await agentsResponse.json();

                // Find the clicked agent
                const agent = agentsData.agents.find(a => a.name === agentName);

                if (!agent) {
                    console.error('Agent not found:', agentName);
                    return;
                }

                // Populate modal with agent data
                agentModalImage.src = agent.image;
                agentModalImage.alt = agentName;
                agentModalName.textContent = agentName;
                agentModalSpecialty.textContent = agent.specialty;
                agentModalDescription.textContent = agent.description;
                agentModalStory.textContent = agent.story;

                // Clear previous tank images
                agentModalTanksContainer.innerHTML = '';

                // Add compatible tanks with clickable links
                if (agent.compatibleTanks && agent.compatibleTanks.length > 0) {
                    agent.compatibleTanks.forEach(tank => {
                        const tankElement = document.createElement('div');
                        tankElement.className = 'agent-modal-tank';

                        // Create link to tank page
                        const tankLink = document.createElement('a');
                        tankLink.href = `../tanks/${tank.slug}`; // Using slug for URL
                        tankLink.style.display = 'contents'; // Makes link inherit parent's display

                        // Create tank image
                        const tankImg = document.createElement('img');
                        tankImg.src = tank.image;
                        tankImg.alt = tank.name;
                        tankImg.loading = 'lazy'; // Lazy loading for better performance

                        // Create tank name
                        const tankName = document.createElement('span');
                        tankName.textContent = tank.name;

                        // Append elements
                        tankLink.appendChild(tankImg);
                        tankLink.appendChild(tankName);
                        tankElement.appendChild(tankLink);
                        agentModalTanksContainer.appendChild(tankElement);
                    });
                }

                // Show modal
                agentModal.classList.add('active');
                agentModalOverlay.classList.add('active');
                document.body.style.overflow = 'hidden';

            } catch (error) {
                console.error('Error loading agent data:', error);
            }
        });
    });

    // Close modal handlers
    agentModalOverlay.addEventListener('click', closeAgentModal);
    agentModalClose.addEventListener('click', closeAgentModal);

    // Close with ESC key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && agentModal.classList.contains('active')) {
            closeAgentModal();
        }
    });

    function closeAgentModal() {
        agentModal.classList.remove('active');
        agentModalOverlay.classList.remove('active');
        document.body.style.overflow = '';
    }
}

// Function to populate tank stats from stock data
function populateTankStats(tankStats) {
    // Helper function to update stat values
    function updateStat(category, statName, value) {
        // Find all stat categories
        const categories = document.querySelectorAll('.stats-category, .full-width-stats-category .stats-category');

        // Find the matching category
        let targetCategory = null;
        categories.forEach(cat => {
            const h3 = cat.querySelector('h3');
            if (h3 && h3.textContent.trim().toUpperCase() === category.toUpperCase()) {
                targetCategory = cat;
            }
        });

        if (!targetCategory) return;

        // Find all stat items in this category
        const statItems = targetCategory.querySelectorAll('.stat-item');

        // Find the matching stat item
        let targetItem = null;
        statItems.forEach(item => {
            const nameElement = item.querySelector('.stat-name');
            if (nameElement && nameElement.textContent.trim().toUpperCase() === statName.toUpperCase()) {
                targetItem = item;
            }
        });

        if (!targetItem) return;

        // Update the value
        const valueElement = targetItem.querySelector('.stat-value');
        if (valueElement) {
            // Format the value appropriately
            let formattedValue = value;
            // Add degree symbol for angle stats
            if (statName.includes('DEPRESSION') || statName.includes('ELEVATION')) {
                formattedValue = value.includes('+') || value.includes('-') ? value : value;
            }
            valueElement.textContent = formattedValue;
        }
    }

    // Firepower stats
    if (tankStats.FIREPOWER) {
        const fp = tankStats.FIREPOWER;
        updateStat('Firepower', 'MAIN SHELL TYPE', fp["MAIN SHELL TYPE"] || "N/A");
        updateStat('Firepower', 'SECONDARY SHELL TYPE', fp["SECONDARY SHELL TYPE"] || "N/A");
        updateStat('Firepower', 'MAIN SHELL PENETRATION', fp["MAIN SHELL PENETRATION"] || "0");
        updateStat('Firepower', 'SECONDARY SHELL PENETRATION', fp["SECONDARY SHELL PENETRATION"] || "0");
        updateStat('Firepower', 'MAIN SHELL VELOCITY', fp["MAIN SHELL VELOCITY"] || "0");
        updateStat('Firepower', 'SECONDARY SHELL VELOCITY', fp["SECONDARY SHELL VELOCITY"] || "0");
        updateStat('Firepower', 'MAIN SHELL DAMAGE', fp["MAIN SHELL DAMAGE"] || "0");
        updateStat('Firepower', 'SECONDARY SHELL DAMAGE', fp["SECONDARY SHELL DAMAGE"] || "0");
        updateStat('Firepower', 'MAIN SHELL EXPLOSION RADIUS', fp["MAIN SHELL EXPLOSION RADIUS"] || "0");
        updateStat('Firepower', 'SECONDARY SHELL EXPLOSION RADIUS', fp["SECONDARY SHELL EXPLOSION RADIUS"] || "0");
        updateStat('Firepower', 'AIMING SPEED', fp["AIMING SPEED"] || "0");
        updateStat('Firepower', 'RELOAD TIME', fp["RELOAD TIME"] || "0");
        updateStat('Firepower', 'RETICLE SIZE MOVING', fp["RETICLE SIZE MOVING"] || "0");
        updateStat('Firepower', 'RETICLE SIZE STATIONARY', fp["RETICLE SIZE STATIONARY"] || "0");
        updateStat('Firepower', 'ACCURACY AFTER SHOT', fp["ACCURACY AFTER SHOT"] || "0");
        updateStat('Firepower', 'ACCURACY MAX', fp["ACCURACY MAX"] || "0");
        updateStat('Firepower', 'OPTIMAL RANGE', fp["OPTIMAL RANGE"] || "0");
        updateStat('Firepower', 'AMMO CRIT MODIFIER', fp["AMMO CRIT MODIFIER"] || "0");
        updateStat('Firepower', 'DAMAGE REDUCTION BEYOND OPTIMAL', fp["DAMAGE REDUCTION BEYOND OPTIMAL"] || "0");
        updateStat('Firepower', 'ENGINE CRIT MODIFIER', fp["ENGINE CRIT MODIFIER"] || "0");
        updateStat('Firepower', 'FALLOFF DISTANCE', fp["FALLOFF DISTANCE"] || "0");
        updateStat('Firepower', 'FUEL CRIT MODIFIER', fp["FUEL CRIT MODIFIER"] || "0");
        updateStat('Firepower', 'INTERNAL MODULE HIT', fp["INTERNAL MODULE HIT"] || "0");
        updateStat('Firepower', 'RAMMING DAMAGE MULTIPLIER', fp["RAMMING DAMAGE MULTIPLIER"] || "0");
        updateStat('Firepower', 'MAGAZINE COUNT', fp["MAGAZINE COUNT"] || "0");
        updateStat('Firepower', 'MAGAZINE SHELL COUNT', fp["MAGAZINE SHELL COUNT"] || "0");
        updateStat('Firepower', 'SHELL LOADING TIME BETWEEN SHOTS', fp["SHELL LOADING TIME BETWEEN SHOTS"] || "0");
        updateStat('Firepower', 'TIME BETWEEN SHOTS', fp["TIME BETWEEN SHOTS"] || "0");
    }

    // Survivability stats
    if (tankStats.SURVIVABILITY) {
        const surv = tankStats.SURVIVABILITY;
        updateStat('Survivability', 'HIT POINTS', surv["HIT POINTS"] || "0");
        updateStat('Survivability', 'TRACK HP', surv["TRACK HP"] || "0");
        updateStat('Survivability', 'TRACK REPAIR TIME', surv["TRACK REPAIR TIME"] || "0");
        updateStat('Survivability', 'ENGINE HP', surv["ENGINE HP"] || "0");
        updateStat('Survivability', 'FRONTAL HULL ARMOR', surv["FRONTAL HULL ARMOR"] || "0");
        updateStat('Survivability', 'TURRET FRONTAL ARMOR', surv["TURRET FRONTAL ARMOR"] || "0");
        updateStat('Survivability', 'SIDE TURRET ARMOUR', surv["SIDE TURRET ARMOUR"] || "0");
        updateStat('Survivability', 'TURRET RING ARMOR', surv["TURRET RING ARMOR"] || "0");
        updateStat('Survivability', 'HULL SIDE ARMOR', surv["HULL SIDE ARMOR"] || "0");
        updateStat('Survivability', 'FIRE RESISTANCE', surv["FIRE RESISTANCE"] || "0");
        updateStat('Survivability', 'INCOMING DAMAGE MITIGATED BY ERA', surv["INCOMING DAMAGE MITIGATED BY ERA"] || "0");
        updateStat('Survivability', 'RADIATION RESISTANCE', surv["RADIATION RESISTANCE"] || "0");
        updateStat('Survivability', 'RAMMING DAMAGE RESISTANCE FRONT', surv["RAMMING DAMAGE RESISTANCE FRONT"] || "0");
        updateStat('Survivability', 'RECOVERY TIME', surv["RECOVERY TIME"] || "0");
        updateStat('Survivability', 'SHOCK RESISTANCE', surv["SHOCK RESISTANCE"] || "0");
        updateStat('Survivability', 'SLOW RESISTANCE', surv["SLOW RESISTANCE"] || "0");
        updateStat('Survivability', 'SPACED ARMOR HP', surv["SPACED ARMOR HP"] || "0");
    }

    // Mobility stats
    if (tankStats.MOBILITY) {
        const mob = tankStats.MOBILITY;
        updateStat('Mobility', 'FORWARD SPEED', mob["FORWARD SPEED"] || "0");
        updateStat('Mobility', 'REVERSE SPEED', mob["REVERSE SPEED"] || "0");
        updateStat('Mobility', 'HULL TRAVERSE', mob["HULL TRAVERSE"] || "0");
        updateStat('Mobility', 'TURRET TRAVERSE SPEED', mob["TURRET TRAVERSE SPEED"] || "0");
        updateStat('Mobility', 'ENGINE POWER', mob["ENGINE POWER"] || "0");
        updateStat('Mobility', 'HANDBRAKE FORCE', mob["HANDBRAKE FORCE"] || "0");
        updateStat('Mobility', 'VEHICLE LATERAL FRICTION', mob["VEHICLE LATERAL FRICTION"] || "0");
        updateStat('Mobility', 'BOOST MODE ENERGY COST', mob["BOOST MODE ENERGY COST"] || "0");
        updateStat('Mobility', 'BOOST MODE ENERGY VOLUME', mob["BOOST MODE ENERGY VOLUME"] || "0");
        updateStat('Mobility', 'BOOST MODE ACCELERATION', mob["BOOST MODE ACCELERATION"] || "0");
        updateStat('Mobility', 'BOOST MODE REGENERATION RATE', mob["BOOST MODE REGENERATION RATE"] || "0");
    }

    // Utility stats
    if (tankStats.UTILITY) {
        const util = tankStats.UTILITY;
        updateStat('Utility', 'MAX ENERGY', util["MAX ENERGY"] || "0");
        updateStat('Utility', 'ENERGY REGENERATION', util["ENERGY REGENERATION"] || "0");
        updateStat('Utility', 'MAIN ABILITY ENERGY COST', util["MAIN ABILITY ENERGY COST"] || "0");
        updateStat('Utility', 'MAIN ABILITY COOLDOWN', util["MAIN ABILITY COOLDOWN"] || "0");
        updateStat('Utility', 'MAIN ABILITY DURATION', util["MAIN ABILITY DURATION"] || "0");
        updateStat('Utility', 'MAIN ABILITY HP', util["MAIN ABILITY HP"] || "0");
        updateStat('Utility', 'SECOND ABILITY ENERGY COST', util["SECOND ABILITY ENERGY COST"] || "0");
        updateStat('Utility', 'SECOND ABILITY COOLDOWN', util["SECOND ABILITY COOLDOWN"] || "0");
        updateStat('Utility', 'SECOND ABILITY DURATION', util["SECOND ABILITY DURATION"] || "0");
        updateStat('Utility', 'SECOND ABILITY HP', util["SECOND ABILITY HP"] || "0");
    }

    // Recon stats
    if (tankStats.RECON) {
        const recon = tankStats.RECON;
        updateStat('Recon', 'AIM INTEL VALUE', recon["AIM INTEL VALUE"] || "0");
        updateStat('Recon', 'BATTLE COMMUINICATION RANGE', recon["BATTLE COMMUINICATION RANGE"] || "0");
        updateStat('Recon', 'ENEMY VISIBILITY SHARE DURATION', recon["ENEMY VISIBILITY SHARE DURATION"] || "0");
        updateStat('Recon', 'HIT INTEL VALUE', recon["HIT INTEL VALUE"] || "0");
        updateStat('Recon', 'MOVING NOISE INTEL', recon["MOVING NOISE INTEL"] || "0");
        updateStat('Recon', 'PERIPHERY INTEL VALUE', recon["PERIPHERY INTEL VALUE"] || "0");
        updateStat('Recon', 'RADAR UPDATE INTERVAL', recon["RADAR UPDATE INTERVAL"] || "0");
        updateStat('Recon', 'SHOT NOISE VALUE', recon["SHOT NOISE VALUE"] || "0");
        updateStat('Recon', 'SPOTTING RANGE', recon["SPOTTING RANGE"] || "0");
        updateStat('Recon', 'VEHICLE CAMOUFLAGE', recon["VEHICLE CAMOUFLAGE"] || "0");
        updateStat('Recon', 'VEHICLE OPTICS', recon["VEHICLE OPTICS"] || "0");
        updateStat('Recon', 'SECOND ZOOM MAGNIFICATION', recon["SECOND ZOOM MAGNIFICATION"] || "0");
        updateStat('Recon', 'THIRD ZOOM MAGNIFICATION', recon["THIRD ZOOM MAGNIFICATION"] || "0");
    }
}

function initializeAccordions() {
    // Initialize strengths accordion
    const strengthsAccordion = document.querySelector('.strengths-accordion');
    if (strengthsAccordion) {
        initializeAccordionEvents(strengthsAccordion);
    }

    // Initialize weaknesses accordion
    const weaknessesAccordion = document.querySelector('.weaknesses-accordion');
    if (weaknessesAccordion) {
        initializeAccordionEvents(weaknessesAccordion);
    }
}

// Update the initializeTankPageElements function to include the accordion initialization
function initializeTankPageElements() {
    // Initialize image gallery
    initializeImageGallery();

    // Initialize Ability Modals
    initializeAbilityModals();

    // Initialize accordions
    initializeAccordions();

    // FAQ Accordion functionality
    const faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach(item => {
        const question = item.querySelector('.faq-question');
        question.addEventListener('click', () => {
            // Close all other FAQ items
            faqItems.forEach(otherItem => {
                if (otherItem !== item) {
                    otherItem.classList.remove('active');
                }
            });

            // Toggle current item
            item.classList.toggle('active');
        });
    });

    // Add intersection observer for animated elements if needed
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('animated');
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.1
        });

        // Observe any elements that need to animate in
        document.querySelectorAll('.map-image, .sidebar-card').forEach(el => {
            observer.observe(el);
        });
    }
}

// Comparison functionality
function initializeComparisonButton() {
    const tankIdMeta = document.querySelector('meta[name="tank-id"]');
    const currentTankId = tankIdMeta ? tankIdMeta.content : null;

    if (!currentTankId) return;

    const compareBtn = document.querySelector('.quick-actions .compare-btn');
    if (!compareBtn) return;

    // Check if current tank is in comparison
    const isInComparison = comparisonTanks.includes(currentTankId);
    updateComparisonButton(compareBtn, isInComparison);

    // Set up click handler
    compareBtn.addEventListener('click', function(e) {
        e.preventDefault();
        handleComparisonClick(currentTankId, compareBtn);
    });

    // Initialize modal
    initializeComparisonModal();
}

function updateComparisonButton(button, isInComparison) {
    if (isInComparison) {
        button.innerHTML = '<i class="fas fa-times"></i><span>Remove from Comparison</span>';
        button.classList.add('added');
    } else {
        button.innerHTML = '<i class="fas fa-exchange-alt"></i><span>Add to Comparison</span>';
        button.classList.remove('added');
    }
}

function handleComparisonClick(tankId, button) {
    const index = comparisonTanks.indexOf(tankId);

    if (index === -1) {
        // Add to comparison
        comparisonTanks.push(tankId);
        showComparisonModal();
    } else {
        // Remove from comparison
        comparisonTanks.splice(index, 1);
    }

    // Update localStorage
    localStorage.setItem('tankComparison', JSON.stringify(comparisonTanks));

    // Update button state
    updateComparisonButton(button, index === -1);
}

function showComparisonModal() {
    const modal = document.getElementById('comparisonModal');
    const overlay = document.getElementById('comparisonModalOverlay');

    if (modal && overlay) {
        modal.classList.add('active');
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function initializeComparisonModal() {
    const modal = document.getElementById('comparisonModal');
    const overlay = document.getElementById('comparisonModalOverlay');
    const closeBtn = document.getElementById('comparisonModalClose');
    const compareBtn = document.getElementById('comparisonModalCompare');

    if (!modal || !overlay) return;

    // Close modal handlers
    function closeModal() {
        modal.classList.remove('active');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', closeModal);
    }

    if (overlay) {
        overlay.addEventListener('click', closeModal);
    }

    if (compareBtn) {
        compareBtn.addEventListener('click', function() {
            if (comparisonTanks.length > 0) {
                window.location.href = '../check-compare';
            }
        });
    }

    // Close with ESC key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && modal.classList.contains('active')) {
            closeModal();
        }
    });
}

function initializeImageGallery() {
    const galleryModal = document.getElementById('galleryModal');
    const galleryMainImage = document.getElementById('galleryMainImage');
    const galleryImageCaption = document.getElementById('galleryImageCaption');
    const galleryThumbnailsContainer = document.getElementById('galleryThumbnailsContainer');
    const galleryCloseBtn = document.getElementById('galleryCloseBtn');
    const galleryPrevBtn = document.getElementById('galleryPrevBtn');
    const galleryNextBtn = document.getElementById('galleryNextBtn');

    // Collect all images from the page that should be in the gallery
    const galleryImages = [];

    // Add main content images
    document.querySelectorAll('.map-image img').forEach(img => {
        galleryImages.push({
            src: img.src,
            alt: img.alt,
            caption: img.nextElementSibling?.textContent || ''
        });
    });

    // Add sidebar gallery images
    document.querySelectorAll('#tankGalleryContainer .gallery-thumbnail').forEach(thumbnail => {
        const img = thumbnail.querySelector('img');
        if (img && img.src && !img.src.includes('imagecomingsoon.webp')) {
            galleryImages.push({
                src: thumbnail.href || img.src,
                alt: img.alt,
                caption: img.alt
            });
        }
    });

    // Also check for any other gallery images in the sidebar
    document.querySelectorAll('.sidebar-card .gallery-thumbnail img').forEach(img => {
        const parentLink = img.closest('a');
        if (parentLink && parentLink.href && !parentLink.href.includes('imagecomingsoon.webp')) {
            // Check if this image is already in the gallery
            const exists = galleryImages.some(g => g.src === parentLink.href);
            if (!exists) {
                galleryImages.push({
                    src: parentLink.href,
                    alt: img.alt,
                    caption: img.alt
                });
            }
        }
    });

    // If no images found, don't initialize the gallery
    if (galleryImages.length === 0) {
        console.log('No gallery images found to initialize');
        return;
    }

    let currentImageIndex = 0;

    // Function to open the gallery at a specific index
    function openGallery(index) {
        if (index < 0 || index >= galleryImages.length) return;

        currentImageIndex = index;
        updateGalleryImage();
        galleryModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    // Function to update the gallery with current image
    function updateGalleryImage() {
        const currentImage = galleryImages[currentImageIndex];
        galleryMainImage.src = currentImage.src;
        galleryMainImage.alt = currentImage.alt;
        galleryImageCaption.textContent = currentImage.caption;

        // Update active thumbnail
        document.querySelectorAll('.gallery-thumbnail-item').forEach((thumb, idx) => {
            thumb.classList.toggle('active', idx === currentImageIndex);
        });

        // Scroll thumbnails to show active one
        const activeThumb = document.querySelector('.gallery-thumbnail-item.active');
        if (activeThumb) {
            activeThumb.scrollIntoView({
                behavior: 'smooth',
                block: 'nearest',
                inline: 'center'
            });
        }
    }

    // Function to close the gallery
    function closeGallery() {
        galleryModal.classList.remove('active');
        document.body.style.overflow = '';
        galleryMainImage.classList.remove('zoomed');
    }

    // Create thumbnail items
    function createThumbnails() {
        galleryThumbnailsContainer.innerHTML = '';
        galleryImages.forEach((img, index) => {
            const thumbItem = document.createElement('div');
            thumbItem.className = 'gallery-thumbnail-item';
            if (index === currentImageIndex) thumbItem.classList.add('active');

            const thumbImg = document.createElement('img');
            thumbImg.src = img.src;
            thumbImg.alt = img.alt;

            thumbItem.appendChild(thumbImg);
            thumbItem.addEventListener('click', () => {
                currentImageIndex = index;
                updateGalleryImage();
            });

            galleryThumbnailsContainer.appendChild(thumbItem);
        });
    }

    // Initialize thumbnails
    createThumbnails();

    // Set up click handlers for all gallery images
    document.querySelectorAll('.map-image img, #tankGalleryContainer .gallery-thumbnail, .sidebar-card .gallery-thumbnail').forEach((element, index) => {
        // Store the index on the element
        const actualIndex = galleryImages.findIndex(img => {
            if (element.tagName === 'A' && element.href) {
                return img.src === element.href;
            }
            if (element.tagName === 'IMG' && element.src) {
                return img.src === element.src;
            }
            return false;
        });

        // If we found a matching image, use that index
        const targetIndex = actualIndex !== -1 ? actualIndex : index % galleryImages.length;

        element.addEventListener('click', (e) => {
            e.preventDefault();
            openGallery(targetIndex);
        });
    });

    // Navigation buttons
    galleryPrevBtn.addEventListener('click', () => {
        currentImageIndex = (currentImageIndex - 1 + galleryImages.length) % galleryImages.length;
        updateGalleryImage();
    });

    galleryNextBtn.addEventListener('click', () => {
        currentImageIndex = (currentImageIndex + 1) % galleryImages.length;
        updateGalleryImage();
    });

    // Close button
    galleryCloseBtn.addEventListener('click', closeGallery);

    // Close when clicking outside the image
    galleryModal.addEventListener('click', (e) => {
        if (e.target === galleryModal) {
            closeGallery();
        }
    });

    // Zoom functionality
    galleryMainImage.addEventListener('click', () => {
        galleryMainImage.classList.toggle('zoomed');
    });

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
        if (!galleryModal.classList.contains('active')) return;

        switch (e.key) {
            case 'Escape':
                closeGallery();
                break;
            case 'ArrowLeft':
                currentImageIndex = (currentImageIndex - 1 + galleryImages.length) % galleryImages.length;
                updateGalleryImage();
                break;
            case 'ArrowRight':
                currentImageIndex = (currentImageIndex + 1) % galleryImages.length;
                updateGalleryImage();
                break;
        }
    });

    // Swipe support for touch devices
    let touchStartX = 0;
    let touchEndX = 0;

    galleryMainImage.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
    }, {
        passive: true
    });

    galleryMainImage.addEventListener('touchend', (e) => {
        touchEndX = e.changedTouches[0].screenX;
        handleSwipe();
    }, {
        passive: true
    });

    function handleSwipe() {
        if (touchStartX - touchEndX > 50) {
            // Swipe left - next image
            currentImageIndex = (currentImageIndex + 1) % galleryImages.length;
            updateGalleryImage();
        } else if (touchEndX - touchStartX > 50) {
            // Swipe right - previous image
            currentImageIndex = (currentImageIndex - 1 + galleryImages.length) % galleryImages.length;
            updateGalleryImage();
        }
    }
}