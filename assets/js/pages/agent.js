// Initialize variables
let currentAgentId = null;

// Agent Page JS for HEAT Labs
document.addEventListener('DOMContentLoaded', function() {
    // Get agent ID from meta tag
    const agentIdMeta = document.querySelector('meta[name="agent-id"]');
    const agentId = agentIdMeta ? agentIdMeta.content : null;

    initializeAgentTabs();

    // Fetch and display view count
    fetchViewCount().then(views => {
        displayViewCounter(views);
    });

    // If agent ID is specified, fetch and populate agent data
    if (agentId) {
        fetchAgentData(agentId);
    } else {
        hideHeroLoading();
    }

    // Initialize any interactive elements specific to agent pages
    initializeAgentPageElements();
});

// Tab switching, same behaviour as the tank page
function initializeAgentTabs() {
    const buttons = document.querySelectorAll('.agent-tab-btn');
    const panels = document.querySelectorAll('.agent-tab-panel');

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
    document.querySelector('.agent-hero-loading')?.classList.add('is-hidden');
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

// Function to display view counter in the agent header
function displayViewCounter(views) {
    const agentMeta = document.querySelector('.agent-meta');
    if (agentMeta) {
        // Check if view counter already exists
        if (!agentMeta.querySelector('.map-views-counter')) {
            const viewCounter = document.createElement('span');
            viewCounter.className = 'map-views-counter';
            viewCounter.innerHTML = `
                <i class="fas fa-eye"></i>
                <span class="map-views-count">${views.totalViews.toLocaleString()}</span> views
            `;
            agentMeta.appendChild(viewCounter);
        }
    }
}

// New function to fetch and display related guides for agents
async function fetchAndDisplayRelatedGuides(agentSlug) {
    try {
        const response = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/guides.json');
        if (!response.ok) {
            throw new Error('Failed to load guides data');
        }

        const data = await response.json();
        const allGuides = data.posts || [];

        // Filter guides that are relevant to this agent
        const relevantGuides = allGuides.filter(guide => {
            if (!guide.sections) return false;
            // Split sections by comma and trim whitespace
            const sections = guide.sections.split(',').map(s => s.trim());
            // Check if 'allAgents' is in sections OR if the agent slug is in sections
            return sections.includes('allAgents') || sections.includes(agentSlug);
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

// Function to update the Related Guides sidebar section for agents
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

// Function to fetch agent data based on ID
async function fetchAgentData(agentId) {
    try {
        // First fetch the agents.json to get the agent details
        const agentsResponse = await fetch('https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Configs/refs/heads/main/agents.json');
        const agentsData = await agentsResponse.json();

        // Find the agent with matching ID
        const agent = agentsData.agents.find(a => a.id.toString() === agentId.toString());

        if (!agent) {
            console.error('Agent not found with ID:', agentId);
            hideHeroLoading();
            return;
        }

        // Update page elements with agent data
        updateAgentPageElements(agent);

        // Populate abilities if available
        if (agent.specialty) {
            populateAbilities(agent);
        }

        // Populate trait if available
        if (agent.trait) {
            populateTrait(agent);
        }

        // Populate compatible tanks if available
        if (agent.compatibleTanks) {
            populateCompatibleTanks(agent.compatibleTanks);
        }

        // Populate agent gallery images
        if (agent.gallery) {
            populateAgentGallery(agent.gallery);
        }

        // Fetch and display related guides if agent has a slug
        if (agent.slug) {
            await fetchAndDisplayRelatedGuides(agent.slug);
        }

    } catch (error) {
        console.error('Error fetching agent data:', error);
        hideHeroLoading();
    }
}

// Function to populate the agent gallery sidebar
function populateAgentGallery(gallery) {
    const galleryContainer = document.getElementById('agentGalleryContainer');
    if (!galleryContainer) {
        console.warn('Agent gallery container not found');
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

function populateAbilities(agent) {
    const abilitiesContainer = document.getElementById('abilities-container');
    if (!abilitiesContainer) return;

    // Clear existing content
    abilitiesContainer.innerHTML = '';

    // Create ability card
    const abilityCard = document.createElement('div');
    abilityCard.className = 'ability-card';

    abilityCard.innerHTML = `
        <div class="ability-info text-center">
            <h4>${agent.specialty}</h4>
            <p class="ability-description">${agent.description}</p>
        </div>
    `;

    abilitiesContainer.appendChild(abilityCard);
}

function populateTrait(agent) {
    const traitContainer = document.getElementById('trait-container');
    if (!traitContainer) return;

    // Clear existing content
    traitContainer.innerHTML = '';

    // Create ability card
    const traitCard = document.createElement('div');
    traitCard.className = 'trait-card';

    traitCard.innerHTML = `
        <div class="trait-info text-center">
            <h4>${agent.trait}</h4>
            <p class="trait-description">${agent.trait_description}</p>
        </div>
    `;

    traitContainer.appendChild(traitCard);
}

function populateCompatibleTanks(tanks) {
    const tanksContainer = document.getElementById('tanks-container');
    if (!tanksContainer) {
        console.error('Tanks container not found');
        return;
    }

    // Clear existing content
    tanksContainer.innerHTML = '';

    // Create tank cards for each tank
    tanks.forEach(tank => {
        const tankCard = document.createElement('div');
        tankCard.className = 'tank-card';
        tankCard.innerHTML = `
            <div class="tank-img-container">
                <img src="${tank.image}" alt="${tank.name}" class="tank-img" loading="lazy" onerror="this.src='https://raw.githubusercontent.com/HEATLabs/HEAT-Labs-Images/refs/heads/main/placeholder/imagefailedtoload.webp'">
            </div>
            <div class="tank-info">
                <h3>${tank.name}</h3>
            </div>
        `;

        // Make the card clickable to go to the tank page
        tankCard.addEventListener('click', () => {
            window.location.href = `../tanks/${tank.slug}`;
        });

        tanksContainer.appendChild(tankCard);
    });

    // Update tank count in header
    const tankCountSpan = document.querySelector('.agent-tank-count') ||
        document.querySelector('.agent-header .agent-meta span:nth-child(2)');
    if (tankCountSpan) {
        tankCountSpan.innerHTML = `<i class="fas fa-users mr-1"></i> Number of Tanks: ${tanks.length}`;
    }
}

function updateAgentPageElements(agent) {
    // Update page title and meta tags
    document.title = `${agent.name} - HEAT Labs`;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = `HEAT Labs - ${agent.name}`;
    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.content = `HEAT Labs - ${agent.name}`;

    // Update header information
    const statusBadge = document.querySelector('.agent-status-badge');
    if (statusBadge && agent.status) {
        statusBadge.textContent = agent.status;
    }

    const agentTitle = document.querySelector('.agent-title');
    if (agentTitle) {
        agentTitle.textContent = agent.name;
    }

    // New pages show the story in the tab, older pages show it in the header
    const story = document.querySelector('.agent-story-text') ||
        document.querySelector('.agent-header .agent-description');
    if (story) {
        story.textContent = agent.story || agent.description || 'Story coming soon.';
    }

    // Update agent image
    const agentImage = document.querySelector('.agent-hero-image') ||
        document.querySelector('.agent-image img');
    if (agentImage && agent.image) {
        agentImage.onload = () => {
            const backdrop = document.querySelector('.agent-hero-backdrop');
            if (backdrop) backdrop.src = agentImage.src;
            hideHeroLoading();
            initializeImageGallery();
        };
        agentImage.onerror = hideHeroLoading;
        agentImage.src = agent.image;
        agentImage.alt = agent.name;
    } else {
        hideHeroLoading();
    }

    // Update sidebar quick facts
    const sidebarQuickFacts = document.querySelector('.sidebar-card ul');
    if (sidebarQuickFacts) {
        sidebarQuickFacts.innerHTML = `
            <li><strong>Agent Status:</strong> ${agent.status}</li>
            <li><strong>Number of Tanks:</strong> ${agent.compatibleTanks ? agent.compatibleTanks.length : 0}</li>
        `;
    }
}

function initializeAgentPageElements() {
    // Initialize image gallery
    initializeImageGallery();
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

    const heroImage = document.querySelector('.agent-hero-image');
    if (heroImage && !heroImage.src.includes('imagecomingsoon.webp')) {
        galleryImages.push({ src: heroImage.src, alt: heroImage.alt, caption: '' });
    }

    // Add main content images
    document.querySelectorAll('.agent-image img').forEach(img => {
        galleryImages.push({
            src: img.src,
            alt: img.alt,
            caption: img.nextElementSibling?.textContent || ''
        });
    });

    // Add sidebar gallery images
    document.querySelectorAll('#agentGalleryContainer .gallery-thumbnail').forEach(thumbnail => {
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
    document.querySelectorAll('.agent-image img, #agentGalleryContainer .gallery-thumbnail, .sidebar-card .gallery-thumbnail').forEach((element, index) => {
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
    document.getElementById('agentHeroExpand')?.addEventListener('click', () => {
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