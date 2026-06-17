// Application State
let state = {
    notes: [],
    filteredNotes: [],
    selectedType: 'all',
    searchQuery: '',
    lastUpdated: null,
    activeTweetNote: null
};

// DOM Elements
const elements = {
    refreshBtn: document.getElementById('refresh-btn'),
    refreshIcon: document.getElementById('refresh-icon'),
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    filterPills: document.getElementById('filter-pills'),
    resultsCount: document.getElementById('results-count'),
    lastUpdatedTime: document.getElementById('last-updated-time'),
    loader: document.getElementById('loader'),
    emptyState: document.getElementById('empty-state'),
    notesGrid: document.getElementById('notes-grid'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    
    // Modal Elements
    tweetModal: document.getElementById('tweet-modal'),
    closeModal: document.getElementById('close-modal'),
    previewType: document.getElementById('preview-type'),
    previewDate: document.getElementById('preview-date'),
    previewText: document.getElementById('preview-text'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCount: document.getElementById('char-count'),
    progressRingCircle: document.getElementById('progress-ring-circle'),
    submitTweetBtn: document.getElementById('submit-tweet-btn')
};

// Initialize the Application
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
});

// Event Listeners Setup
function setupEventListeners() {
    // Refresh button
    elements.refreshBtn.addEventListener('click', fetchReleaseNotes);
    
    // Search input
    elements.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value.toLowerCase().trim();
        elements.clearSearch.style.display = state.searchQuery ? 'block' : 'none';
        filterAndRender();
    });
    
    // Clear search
    elements.clearSearch.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.clearSearch.style.display = 'none';
        filterAndRender();
    });
    
    // Reset filters empty state button
    elements.resetFiltersBtn.addEventListener('click', resetFilters);
    
    // Filter pills
    elements.filterPills.addEventListener('click', (e) => {
        const pill = e.target.closest('.pill');
        if (!pill) return;
        
        // Remove active class from all pills
        elements.filterPills.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        // Add active class to clicked pill
        pill.classList.add('active');
        
        state.selectedType = pill.dataset.type;
        filterAndRender();
    });
    
    // Close modal
    elements.closeModal.addEventListener('click', hideTweetModal);
    
    // Close modal by clicking outside
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) {
            hideTweetModal();
        }
    });
    
    // Tweet textarea live validation
    elements.tweetTextarea.addEventListener('input', handleTweetInput);
    
    // Submit tweet button
    elements.submitTweetBtn.addEventListener('click', submitTweet);
}

// Fetch Release Notes from API
async function fetchReleaseNotes() {
    showLoader(true);
    elements.refreshIcon.classList.add('spin');
    elements.refreshBtn.disabled = true;
    
    try {
        const response = await fetch('/api/release-notes');
        const data = await response.json();
        
        if (data.success) {
            state.notes = data.notes;
            state.lastUpdated = new Date();
            updateLastUpdatedTime();
            filterAndRender();
        } else {
            showError('Failed to fetch release notes: ' + data.error);
        }
    } catch (err) {
        showError('Network error while fetching release notes.');
        console.error(err);
    } finally {
        showLoader(false);
        elements.refreshIcon.classList.remove('spin');
        elements.refreshBtn.disabled = false;
    }
}

// Filter and Render logic
function filterAndRender() {
    // Apply type filter and search query
    state.filteredNotes = state.notes.filter(note => {
        const matchesType = state.selectedType === 'all' || note.type.toLowerCase() === state.selectedType.toLowerCase();
        
        const searchContent = `${note.type} ${note.date} ${note.text}`.toLowerCase();
        const matchesSearch = !state.searchQuery || searchContent.includes(state.searchQuery);
        
        return matchesType && matchesSearch;
    });
    
    renderNotes();
}

// Render the filtered cards list
function renderNotes() {
    // Update count
    const count = state.filteredNotes.length;
    elements.resultsCount.textContent = `Showing ${count} update${count !== 1 ? 's' : ''}`;
    
    // Clear current grid
    elements.notesGrid.innerHTML = '';
    
    if (count === 0) {
        elements.notesGrid.style.display = 'none';
        elements.emptyState.style.display = 'flex';
        return;
    }
    
    elements.notesGrid.style.display = 'grid';
    elements.emptyState.style.display = 'none';
    
    state.filteredNotes.forEach((note, index) => {
        const card = createNoteCard(note, index);
        elements.notesGrid.appendChild(card);
    });
}

// Create Card DOM Element
function createNoteCard(note, index) {
    const card = document.createElement('article');
    card.className = 'note-card';
    card.style.animationDelay = `${index * 0.05}s`;
    
    // Map badge classes
    const typeLower = note.type.toLowerCase();
    let badgeClass = 'badge-general';
    if (['feature', 'announcement', 'change', 'deprecation', 'fix', 'issue'].includes(typeLower)) {
        badgeClass = `badge-${typeLower}`;
    }
    
    card.innerHTML = `
        <div class="card-header">
            <div class="meta-group">
                <span class="badge ${badgeClass}">${note.type}</span>
                <span class="note-date">
                    <i class="fa-regular fa-calendar"></i>
                    ${note.date}
                </span>
            </div>
        </div>
        <div class="card-content">
            ${note.content}
        </div>
        <div class="card-actions">
            <button class="btn-action btn-action-copy" title="Copy update text">
                <i class="fa-regular fa-copy"></i>
                <span>Copy</span>
            </button>
            <button class="btn-action btn-action-tweet" title="Share on Twitter/X">
                <i class="fa-brands fa-x-twitter"></i>
                <span>Tweet</span>
            </button>
        </div>
    `;
    
    // Copy Event
    card.querySelector('.btn-action-copy').addEventListener('click', () => {
        navigator.clipboard.writeText(`${note.date} - ${note.type}: ${note.text}`);
        showCopyNotification(card.querySelector('.btn-action-copy'));
    });
    
    // Tweet Event
    card.querySelector('.btn-action-tweet').addEventListener('click', () => {
        openTweetComposer(note);
    });
    
    return card;
}

// Helper: Show notification for successful copy
function showCopyNotification(button) {
    const originalContent = button.innerHTML;
    button.innerHTML = `<i class="fa-solid fa-check" style="color: #34d399;"></i> <span style="color: #34d399;">Copied!</span>`;
    button.disabled = true;
    
    setTimeout(() => {
        button.innerHTML = originalContent;
        button.disabled = false;
    }, 2000);
}

// Open Tweet Composer Modal
function openTweetComposer(note) {
    state.activeTweetNote = note;
    
    // Fill original note preview
    elements.previewType.className = `badge badge-${note.type.toLowerCase()}`;
    elements.previewType.textContent = note.type;
    elements.previewDate.textContent = note.date;
    elements.previewText.textContent = note.text;
    
    // Compose default tweet text within X/Twitter character limits (280)
    // Format: "BigQuery Update [Date]: Note text... Link"
    const prefix = `BigQuery [${note.type}] (${note.date}): `;
    const suffix = `\n\nRead more: ${note.link}`;
    
    // Calculate remaining chars for the body
    const totalFixedLength = prefix.length + suffix.length;
    const maxTextLength = 280 - totalFixedLength - 3; // 3 for "..."
    
    let noteText = note.text;
    if (noteText.length > maxTextLength) {
        noteText = noteText.substring(0, maxTextLength).trim() + "...";
    }
    
    elements.tweetTextarea.value = `${prefix}${noteText}${suffix}`;
    
    // Show Modal
    elements.tweetModal.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Lock background scroll
    
    // Run input validation once to trigger counters/animations
    handleTweetInput();
}

function hideTweetModal() {
    elements.tweetModal.style.display = 'none';
    document.body.style.overflow = 'auto'; // Unlock scroll
    state.activeTweetNote = null;
}

// Handle text input inside Tweet Composer
function handleTweetInput() {
    const text = elements.tweetTextarea.value;
    const maxLength = 280;
    const remaining = maxLength - text.length;
    
    // Update char counter text
    elements.charCount.textContent = remaining;
    
    // Highlight states based on remaining chars
    elements.charCount.classList.remove('warning', 'danger');
    if (remaining <= 20 && remaining >= 0) {
        elements.charCount.classList.add('warning');
    } else if (remaining < 0) {
        elements.charCount.classList.add('danger');
    }
    
    // Update circular progress ring
    const radius = 14;
    const circumference = 2 * Math.PI * radius; // ~88
    
    let progress = Math.min(text.length / maxLength, 1);
    let offset = circumference - (progress * circumference);
    
    elements.progressRingCircle.style.strokeDashoffset = offset;
    
    // Change progress ring color
    if (remaining < 0) {
        elements.progressRingCircle.style.stroke = '#f87171'; // Red
        elements.submitTweetBtn.disabled = true;
    } else if (remaining <= 20) {
        elements.progressRingCircle.style.stroke = '#fbbf24'; // Yellow
        elements.submitTweetBtn.disabled = false;
    } else {
        elements.progressRingCircle.style.stroke = '#3b82f6'; // Blue
        elements.submitTweetBtn.disabled = false;
    }
}

// Send user to Twitter Web Intent
function submitTweet() {
    const text = elements.tweetTextarea.value;
    if (text.length > 280) return; // double check validation
    
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(tweetUrl, '_blank', 'noopener,noreferrer');
    
    hideTweetModal();
}

// Reset Search & Filters
function resetFilters() {
    elements.searchInput.value = '';
    state.searchQuery = '';
    elements.clearSearch.style.display = 'none';
    
    // Set pill back to 'all'
    elements.filterPills.querySelectorAll('.pill').forEach(p => {
        if (p.dataset.type === 'all') {
            p.classList.add('active');
        } else {
            p.classList.remove('active');
        }
    });
    
    state.selectedType = 'all';
    filterAndRender();
}

// UI State Toggles
function showLoader(show) {
    elements.loader.style.display = show ? 'flex' : 'none';
    if (show) {
        elements.notesGrid.style.display = 'none';
        elements.emptyState.style.display = 'none';
    }
}

function updateLastUpdatedTime() {
    if (state.lastUpdated) {
        const timeStr = state.lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        elements.lastUpdatedTime.textContent = `Last updated: ${timeStr}`;
    }
}

function showError(message) {
    alert(message); // fallback simple alert. Beautiful overlays or toast can be added.
}
