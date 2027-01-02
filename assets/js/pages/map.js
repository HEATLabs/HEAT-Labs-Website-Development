// Map Page JS for HEAT Labs
document.addEventListener('DOMContentLoaded', function() {
    initializeMapTabs();

    // Fetch and display view count
    fetchViewCount().then(views => {
        const mapMeta = document.querySelector('.map-meta');
        if (mapMeta) {
            const viewCounter = document.createElement('span');
            viewCounter.className = 'map-views-counter';
            viewCounter.innerHTML = `
                <i class="fas fa-eye"></i>
                <span class="map-views-count">${views.totalViews.toLocaleString()}</span> views
            `;
            mapMeta.appendChild(viewCounter);
        }
    });

    // Initialize any interactive elements specific to map pages
    initializeMapPageElements();

    // Fetch map data
    fetchMapDataAndInitialize();
});

// Tab switching, same behaviour as the tank page
function initializeMapTabs() {
    const buttons = document.querySelectorAll('.map-tab-btn');
    const panels = document.querySelectorAll('.map-tab-panel');

    const activate = tabId => {
        if (!Array.from(buttons).some(button => button.dataset.tab === tabId)) return;
        buttons.forEach(button => button.classList.toggle('active', button.dataset.tab === tabId));
        panels.forEach(panel => panel.classList.toggle('active', panel.id === tabId));
    };

    buttons.forEach(button => {
        button.addEventListener('click', () => {
            activate(button.dataset.tab);
            history.replaceState(null, '', `#${button.dataset.tab}`);
        });
    });

    window.addEventListener('hashchange', () => activate(window.location.hash.substring(1)));
    activate(window.location.hash.substring(1));
}

function hideHeroLoading() {
    document.querySelector('.map-hero-loading')?.classList.add('is-hidden');
}

// Fetch map data
async function fetchMapDataAndInitialize() {
    try {
        // Get the current page slug from the URL
        const currentPath = window.location.pathname;
        let slug = currentPath.split('/').pop() || '';
        slug = slug.replace(/\.html$/, '');

        if (slug === '') {
            const pathParts = currentPath.split('/').filter(part => part !== '');
            slug = pathParts[pathParts.length - 1] || '';
        }

        if (!slug || slug === 'maps' || slug === '') {
            console.log('No valid map slug found');
            hideHeroLoading();
            return;
        }

        // Fetch the maps data from GitHub
        const response = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/maps.json');
        if (!response.ok) {
            throw new Error('Failed to load map data');
        }

        const data = await response.json();
        const mapData = data.maps.find(map => map.slug === slug);

        if (!mapData) {
            console.warn('No map data found for slug:', slug);
            hideHeroLoading();
            return;
        }

        console.log('Found map data:', mapData.name);

        // Update map header (title, description, type badge)
        updateMapHeader(mapData);

        // Update map introduction
        updateMapIntroduction(mapData);

        // Populate map gallery images
        populateMapGallery(mapData.gallery);

        // Update sidebar quick facts
        updateQuickFacts(mapData);

        // Initialize gamemode selector with the same data
        renderGamemodeSelector(mapData);

        // Fetch and display related guides
        await fetchAndDisplayRelatedGuides(slug);

        // Initialize interactive map zoom
        setTimeout(() => {
            initializeInteractiveMapZoom();
        }, 150);

    } catch (error) {
        console.error('Error loading map data:', error);
        hideHeroLoading();
    }
}

// Function to update the map header (title, description, and type badge)
function updateMapHeader(mapData) {
    // Update the map title
    const mapTitle = document.querySelector('.map-title');
    if (mapTitle) {
        mapTitle.textContent = mapData.name || 'Map';
    } else {
        console.warn('Map title element not found');
    }

    // Update the map description
    const mapDescription = document.querySelector('.map-description');
    if (mapDescription) {
        mapDescription.textContent = mapData.description || 'Loading';
    } else {
        console.warn('Map description element not found');
    }

    // Update the map type badge
    const typeBadge = document.querySelector('.map-type-badge');
    if (typeBadge) {
        const mapType = mapData.type || 'Unknown Type';
        typeBadge.textContent = mapType;
    } else {
        console.warn('Map type badge element not found');
    }
}

// Function to update the hero image and introduction text
function updateMapIntroduction(mapData) {
    const introParagraph = document.querySelector('.map-introduction-text') ||
        document.querySelector('#map-introduction')?.parentElement.querySelector('p.text-center');
    if (introParagraph && mapData.introduction) {
        introParagraph.textContent = mapData.introduction;
    }

    // New pages use the hero, older pages still use the inline image
    const image = document.querySelector('.map-hero-image') ||
        document.querySelector('#map-introduction ~ .map-image img');
    if (!image || !mapData.image) {
        hideHeroLoading();
        return;
    }

    image.onload = () => {
        hideHeroLoading();
        initializeImageGallery();
    };
    image.onerror = hideHeroLoading;
    image.src = mapData.image;
    image.alt = `${mapData.name} Overview`;
}

// Function to populate the map gallery sidebar
function populateMapGallery(gallery) {
    const galleryContainer = document.getElementById('mapGalleryContainer');
    if (!galleryContainer) {
        console.warn('Gallery container not found');
        return;
    }

    // Clear existing content
    galleryContainer.innerHTML = '';

    // Read every image_N entry from the JSON, in numeric order
    const views = Object.keys(gallery || {})
        .filter(key => /^image_\d+$/.test(key))
        .sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)))
        .map(key => ({ key }));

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
    availableViews.forEach((view, position) => {
        const imageUrl = gallery[view.key];
        const thumbnail = document.createElement('a');
        thumbnail.className = 'gallery-thumbnail';
        thumbnail.href = imageUrl;
        thumbnail.setAttribute('data-gallery-image', view.key);

        // Sidebar shows the first 4 only, the rest are still part of the full gallery
        if (position >= 4) {
            thumbnail.style.display = 'none';
        }

        const img = document.createElement('img');
        // Only the visible thumbnails get a src, the rest load when the gallery is opened
        if (position < 4) {
            img.src = imageUrl;
        }
        img.alt = 'Gallery image';
        img.loading = 'lazy';

        // Add error handling for broken images
        img.onerror = function() {
            this.src = 'https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Images/refs/heads/main/placeholder/imagecomingsoon.webp';
            this.alt = 'Image not available';
        };

        thumbnail.appendChild(img);
        galleryContainer.appendChild(thumbnail);
    });

    // Re-initialize the image gallery to include new images
    setTimeout(() => {
        initializeImageGallery();
    }, 100);
}

// New function to fetch and display related guides
async function fetchAndDisplayRelatedGuides(mapSlug) {
    try {
        const response = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/guides.json');
        if (!response.ok) {
            throw new Error('Failed to load guides data');
        }

        const data = await response.json();
        const allGuides = data.posts || [];

        // Filter guides that are relevant to this map
        const relevantGuides = allGuides.filter(guide => {
            if (!guide.sections) return false;
            // Split sections by comma and trim whitespace
            const sections = guide.sections.split(',').map(s => s.trim());
            // Check if 'allMaps' is in sections OR if the map slug is in sections
            return sections.includes('allMaps') || sections.includes(mapSlug);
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

// Function to update the Related Guides sidebar section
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

// Helper function to replace {mapName} placeholders in text
function replaceMapNamePlaceholders(text, mapName) {
    if (!text) return text;
    return text.replace(/\{mapName\}/g, mapName);
}

// Function to render gamemode selector and details
function renderGamemodeSelector(mapData) {
    const gamemodes = mapData.gamemodes || {};
    const modeKeys = Object.keys(gamemodes);

    if (modeKeys.length === 0) {
        // If no gamemodes at all, show a message
        const container = document.getElementById('gamemodeButtonsContainer');
        if (container) {
            container.innerHTML = '<p class="text-gray-500">No gamemode information available for this map yet.</p>';
        }
        return;
    }

    // Get the buttons container
    const buttonsContainer = document.getElementById('gamemodeButtonsContainer');
    if (!buttonsContainer) return;

    // Clear existing buttons
    buttonsContainer.innerHTML = '';

    // Create buttons for each gamemode (including 'unknown')
    modeKeys.forEach((key, index) => {
        const mode = gamemodes[key];
        const button = document.createElement('button');
        button.className = `gamemode-selector-btn ${index === 0 ? 'active' : ''}`;
        button.dataset.gamemode = key;
        button.dataset.index = index;
        // Use the mode_name from the data, or fallback to formatted key
        let displayName = mode.mode_name || key.replace('_', ' ').toUpperCase();
        // If it's the unknown gamemode, show "Unknown" or the provided name
        if (key === 'unknown' && mode.mode_name) {
            displayName = mode.mode_name;
        }
        button.textContent = displayName;
        buttonsContainer.appendChild(button);
    });

    // Set first gamemode as active by default and display its data
    const firstKey = modeKeys[0];
    if (firstKey) {
        updateGamemodeDetails(gamemodes[firstKey], mapData.name);
        // Update the gamemode content (overview, pro tip, image) for the first gamemode
        updateGamemodeContent(firstKey, gamemodes[firstKey], mapData.name);
    }

    // Add click event listeners to the new buttons
    buttonsContainer.querySelectorAll('.gamemode-selector-btn').forEach(button => {
        button.addEventListener('click', function(e) {
            e.preventDefault();

            // Remove active class from all buttons
            buttonsContainer.querySelectorAll('.gamemode-selector-btn').forEach(btn => {
                btn.classList.remove('active');
            });

            // Add active class to clicked button
            this.classList.add('active');

            // Get the gamemode key and update details
            const modeKey = this.dataset.gamemode;
            if (modeKey && gamemodes[modeKey]) {
                updateGamemodeDetails(gamemodes[modeKey], mapData.name);
                updateGamemodeContent(modeKey, gamemodes[modeKey], mapData.name);
            }
        });
    });
}

// Function to update gamemode details in the UI
function updateGamemodeDetails(modeData, mapName) {
    // Helper to replace placeholders
    const replacePlaceholders = (text) => replaceMapNamePlaceholders(text, mapName || 'this map');

    // Update description
    const descriptionElement = document.getElementById('modeDescription');
    if (descriptionElement) {
        descriptionElement.textContent = replacePlaceholders(modeData.mode_description) || 'No description available';
    }

    // Update Match Format
    const matchFormat = document.getElementById('matchFormat');
    const matchFormatDesc = document.getElementById('matchFormatDesc');
    if (matchFormat) {
        matchFormat.textContent = replacePlaceholders(modeData.match_format) || 'Unknown Format';
    }
    if (matchFormatDesc) {
        matchFormatDesc.textContent = replacePlaceholders(modeData.match_format_description) || 'Match format details coming soon';
    }

    // Update Time Limit
    const timeLimit = document.getElementById('timeLimit');
    const timeLimitDesc = document.getElementById('timeLimitDesc');
    if (timeLimit) {
        timeLimit.textContent = replacePlaceholders(modeData.max_match_time) || 'Unknown Time Limit';
    }
    if (timeLimitDesc) {
        timeLimitDesc.textContent = replacePlaceholders(modeData.max_match_description) || 'Time limit details coming soon';
    }

    // Update Control Points
    const controlPoints = document.getElementById('controlPoints');
    const controlPointsDesc = document.getElementById('controlPointsDesc');
    if (controlPoints) {
        controlPoints.textContent = replacePlaceholders(modeData.control_points) || 'Unknown Control Points';
    }
    if (controlPointsDesc) {
        controlPointsDesc.textContent = replacePlaceholders(modeData.control_points_description) || 'Control point details coming soon';
    }

    // Update Win Condition
    const winCondition = document.getElementById('winCondition');
    const winConditionDesc = document.getElementById('winConditionDesc');
    if (winCondition) {
        winCondition.textContent = replacePlaceholders(modeData.win_condition) || 'Unknown Win Condition';
    }
    if (winConditionDesc) {
        winConditionDesc.textContent = replacePlaceholders(modeData.win_condition_description) || 'Win condition details coming soon';
    }
}

// Updated function to update gamemode content (overview, pro tip, and overview image)
function updateGamemodeContent(modeKey, modeData, mapName) {
    // Helper to replace placeholders
    const replacePlaceholders = (text) => replaceMapNamePlaceholders(text, mapName || 'this map');

    // Find the gamemode section for this mode
    // We use the standard section since we're reusing the same DOM structure
    const gamemodeSection = document.getElementById('standard');
    if (!gamemodeSection) {
        console.warn('Standard gamemode section not found');
        return;
    }

    // Update the overview text - look for the paragraph with class 'text-center' inside the standard section
    const overviewParagraph = gamemodeSection.querySelector('.mode-overview-text');
    if (overviewParagraph && modeData.overview) {
        overviewParagraph.textContent = replacePlaceholders(modeData.overview);
    } else if (overviewParagraph) {
        overviewParagraph.textContent = 'We\'re still working on a strategic summary for this map. An overview of key zones, terrain features, and battle flow will be available here shortly.';
    }

    // Update the pro tip text - look for the paragraph inside the tip-box
    const tipBoxParagraph = gamemodeSection.querySelector('.tip-box p');
    if (tipBoxParagraph && modeData.pro_tip) {
        tipBoxParagraph.textContent = replacePlaceholders(modeData.pro_tip);
    } else if (tipBoxParagraph) {
        tipBoxParagraph.textContent = 'Tips for this map are currently unavailable. Check back later for useful strategies and recommendations.';
    }

    // Update the overview image - look for the img inside the map-image div within the standard section
    const overviewImage = gamemodeSection.querySelector('.map-image img');
    if (overviewImage && modeData.topDown) {
        overviewImage.src = modeData.topDown;
        overviewImage.alt = `${mapName || 'Map'} - ${modeData.mode_name || modeKey} Overview`;
    } else if (overviewImage) {
        // If no topDown image, use the main map image as fallback
        const mapImage = document.querySelector('.map-hero-image');
        if (mapImage) {
            overviewImage.src = mapImage.src;
            overviewImage.alt = `${mapName || 'Map'} Overview`;
        }
    }

}

// Function to fetch view count from API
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

// Function to update the quick facts sidebar card
function updateQuickFacts(mapData) {
    // Find the Quick Facts card by looking for the heading text
    const allCards = document.querySelectorAll('.sidebar-card');
    let quickFactsCard = null;

    allCards.forEach(card => {
        const h3 = card.querySelector('h3');
        if (h3 && h3.textContent.trim() === 'Map Quick Facts') {
            quickFactsCard = card;
        }
    });

    if (!quickFactsCard) {
        console.warn('Map Quick Facts card not found in DOM');
        return;
    }

    // Get all list items in the card
    const listItems = quickFactsCard.querySelectorAll('li');

    if (listItems.length < 3) {
        console.warn('Not enough list items found in Quick Facts card');
        return;
    }

    // Update Size (first list item)
    const sizeSpan = listItems[0].querySelector('span');
    if (sizeSpan) {
        sizeSpan.textContent = mapData.size || 'Info coming soon';
    } else {
        const strong = listItems[0].querySelector('strong');
        if (strong) {
            const textNode = strong.nextSibling;
            if (textNode) {
                textNode.textContent = ' ' + (mapData.size || 'Info coming soon');
            }
        }
    }

    // Update Terrain (second list item)
    const terrainSpan = listItems[1].querySelector('span');
    if (terrainSpan) {
        terrainSpan.textContent = mapData.terrain || 'Info coming soon';
    } else {
        const strong = listItems[1].querySelector('strong');
        if (strong) {
            const textNode = strong.nextSibling;
            if (textNode) {
                textNode.textContent = ' ' + (mapData.terrain || 'Info coming soon');
            }
        }
    }

    // Update Game Modes (third list item)
    const modesSpan = listItems[2].querySelector('span');
    let modesText = 'Info coming soon';

    if (mapData.gamemodes) {
        const modeNames = Object.keys(mapData.gamemodes)
            .map(key => {
                const mode = mapData.gamemodes[key];
                // Get the mode name from the object, or fallback to formatted key
                if (mode && mode.mode_name) {
                    return mode.mode_name;
                }
                // Format the key as a readable name
                return key.split('_')
                    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                    .join(' ');
            })
            .filter(name => name && name !== '');

        if (modeNames.length > 0) {
            modesText = modeNames.join(', ');
        }
    }

    if (modesSpan) {
        modesSpan.textContent = modesText;
    } else {
        const strong = listItems[2].querySelector('strong');
        if (strong) {
            const textNode = strong.nextSibling;
            if (textNode) {
                textNode.textContent = ' ' + modesText;
            }
        }
    }
}

function initializeMapPageElements() {
    // Initialize image gallery
    initializeImageGallery();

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

function initializeImageGallery() {
    // Remove listeners from any earlier initialization, otherwise one click acts several times
    initializeImageGallery.listeners?.abort();
    initializeImageGallery.listeners = new AbortController();
    const { signal } = initializeImageGallery.listeners;

    const galleryModal = document.getElementById('galleryModal');
    const galleryMainImage = document.getElementById('galleryMainImage');
    const galleryImageCaption = document.getElementById('galleryImageCaption');
    const galleryThumbnailsContainer = document.getElementById('galleryThumbnailsContainer');
    const galleryCloseBtn = document.getElementById('galleryCloseBtn');
    const galleryPrevBtn = document.getElementById('galleryPrevBtn');
    const galleryNextBtn = document.getElementById('galleryNextBtn');

    // Collect all images from the page that should be in the gallery
    const galleryImages = [];

    const heroImage = document.querySelector('.map-hero-image');
    if (heroImage && !heroImage.src.includes('imagecomingsoon.webp')) {
        galleryImages.push({ src: heroImage.src, alt: heroImage.alt, caption: '' });
    }

    // Add main content images
    document.querySelectorAll('.map-image img').forEach(img => {
        // Skip images that are inside interactive containers
        const parentContainer = img.closest('.interactive-map-container');
        if (!parentContainer) {
            galleryImages.push({
                src: img.src,
                alt: img.alt,
                caption: img.nextElementSibling?.textContent || ''
            });
        }
    });

    // Add sidebar gallery images
    document.querySelectorAll('#mapGalleryContainer .gallery-thumbnail').forEach(thumbnail => {
        const img = thumbnail.querySelector('img');
        // Hidden thumbnails have no src yet, so fall back to the link
        const source = img && (img.getAttribute('src') || thumbnail.href);
        if (source && !source.includes('imagecomingsoon.webp')) {
            galleryImages.push({
                src: thumbnail.href || img.src,
                alt: img.alt,
                caption: ''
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
                    caption: ''
                });
            }
        }
    });

    // Drop duplicates (the hero image is often in the gallery too)
    const unique = [...new Map(galleryImages.map(item => [item.src, item])).values()];
    galleryImages.length = 0;
    galleryImages.push(...unique);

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
        // Build thumbnails only when the gallery opens, so page load stays light
        createThumbnails();
        galleryModal.classList.add('active');
        updateGalleryImage();
        document.body.style.overflow = 'hidden';
    }

    // Function to update the gallery with current image
    function updateGalleryImage() {
        const currentImage = galleryImages[currentImageIndex];
        galleryMainImage.src = currentImage.src;
        galleryMainImage.alt = currentImage.alt;
        galleryImageCaption.textContent = currentImage.caption;
        // Hide the caption bar when there is no caption
        galleryImageCaption.style.display = currentImage.caption.trim() ? '' : 'none';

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

        // Keep a long strip scrollable, including the first thumbnails when it is centered
        galleryThumbnailsContainer.style.overflowX = 'auto';
        if (getComputedStyle(galleryThumbnailsContainer).justifyContent === 'center') {
            galleryThumbnailsContainer.style.justifyContent = 'safe center';
        }
        galleryImages.forEach((img, index) => {
            const thumbItem = document.createElement('div');
            thumbItem.className = 'gallery-thumbnail-item';
            thumbItem.style.flexShrink = '0';
            if (index === currentImageIndex) thumbItem.classList.add('active');

            const thumbImg = document.createElement('img');
            thumbImg.loading = 'lazy';
            thumbImg.src = img.src;
            thumbImg.alt = img.alt;

            thumbItem.appendChild(thumbImg);
            thumbItem.addEventListener('click', () => {
                currentImageIndex = index;
                updateGalleryImage();
            }, { signal });

            galleryThumbnailsContainer.appendChild(thumbItem);
        });
    }

    // Set up click handlers for all gallery images
    document.querySelectorAll('.map-image img:not(.interactive-map-container img), #mapGalleryContainer .gallery-thumbnail, .sidebar-card .gallery-thumbnail').forEach((element, index) => {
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
        }, { signal });
    });

    // Hero expand button
    document.getElementById('mapHeroExpand')?.addEventListener('click', () => {
        const index = galleryImages.findIndex(item => item.src === heroImage.src);
        openGallery(Math.max(index, 0));
    }, { signal });

    // Navigation buttons
    galleryPrevBtn.addEventListener('click', () => {
        currentImageIndex = (currentImageIndex - 1 + galleryImages.length) % galleryImages.length;
        updateGalleryImage();
    }, { signal });

    galleryNextBtn.addEventListener('click', () => {
        currentImageIndex = (currentImageIndex + 1) % galleryImages.length;
        updateGalleryImage();
    }, { signal });

    // Close button
    galleryCloseBtn.addEventListener('click', closeGallery, { signal });

    // Close when clicking outside the image
    galleryModal.addEventListener('click', (e) => {
        if (e.target === galleryModal) {
            closeGallery();
        }
    }, { signal });

    // Zoom functionality
    galleryMainImage.addEventListener('click', () => {
        galleryMainImage.classList.toggle('zoomed');
    }, { signal });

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
    }, { signal });

    // Swipe support for touch devices
    let touchStartX = 0;
    let touchEndX = 0;

    galleryMainImage.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
    }, {
        passive: true,
        signal
    });

    galleryMainImage.addEventListener('touchend', (e) => {
        touchEndX = e.changedTouches[0].screenX;
        handleSwipe();
    }, {
        passive: true,
        signal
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

// Initialize interactive zoom for the top-down image. Safe to call repeatedly
function initializeInteractiveMapZoom() {
    document.querySelectorAll('.gamemode-section .map-image').forEach(wrapper => {
        const img = wrapper.querySelector('img');
        if (!img || wrapper.closest('.interactive-map-container')) return;

        const container = document.createElement('div');
        container.className = 'interactive-map-container';
        wrapper.parentNode.insertBefore(container, wrapper);
        container.appendChild(wrapper);
        setupZoomControls(container, img);
    });
}

function setupZoomControls(container, img) {
    let zoom = 1;
    let x = 0;
    let y = 0;
    let drag = null;

    const controls = document.createElement('div');
    controls.className = 'zoom-controls';
    controls.innerHTML = [['in', 'plus', 'Zoom in'], ['reset', 'home', 'Reset view'], ['out', 'minus', 'Zoom out']]
        .map(([action, icon, label]) => `
            <button type="button" class="map-control-btn" data-action="${action}" aria-label="${label}">
                <i class="fas fa-${icon}"></i>
            </button>`)
        .join('');
    container.appendChild(controls);

    function update() {
        const maxX = Math.max(0, (img.offsetWidth * zoom - container.clientWidth) / 2);
        const maxY = Math.max(0, (img.offsetHeight * zoom - container.clientHeight) / 2);
        x = Math.max(-maxX, Math.min(maxX, x));
        y = Math.max(-maxY, Math.min(maxY, y));
        img.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
        container.classList.toggle('is-zoomed', zoom > 1);
    }

    function setZoom(value) {
        zoom = Math.max(1, Math.min(5, value));
        update();
    }

    function reset() {
        x = 0;
        y = 0;
        setZoom(1);
    }

    function onImageChange() {
        container.classList.toggle('is-placeholder', img.src.includes('placeholder'));
        reset();
    }

    img.addEventListener('load', onImageChange);
    onImageChange();

    controls.addEventListener('pointerdown', e => e.stopPropagation());
    controls.addEventListener('click', e => {
        const action = e.target.closest('button')?.dataset.action;
        if (action === 'in') setZoom(zoom * 1.2);
        if (action === 'out') setZoom(zoom / 1.2);
        if (action === 'reset') reset();
    });

    container.addEventListener('pointerdown', e => {
        if (zoom === 1 || e.button !== 0) return;
        drag = { startX: e.clientX - x, startY: e.clientY - y };
        container.setPointerCapture(e.pointerId);
    });
    container.addEventListener('pointermove', e => {
        if (!drag) return;
        x = e.clientX - drag.startX;
        y = e.clientY - drag.startY;
        update();
    });
    ['pointerup', 'pointercancel'].forEach(type => container.addEventListener(type, () => drag = null));

    container.addEventListener('wheel', e => {
        if (container.classList.contains('is-placeholder')) return;
        // Let the page scroll when already fully zoomed out
        if (e.deltaY > 0 && zoom === 1) return;
        e.preventDefault();
        setZoom(e.deltaY < 0 ? zoom * 1.2 : zoom / 1.2);
    }, { passive: false });

    window.addEventListener('resize', reset);
}