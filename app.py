import os
import requests
import urllib3
import feedparser
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template
from datetime import datetime

# Suppress insecure request warnings if user runs in environments with SSL verification issues
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_notes():
    try:
        # Fetch RSS feed with SSL verification disabled to prevent certificate errors
        response = requests.get(FEED_URL, verify=False, timeout=15)
        if response.status_code != 200:
            return None, f"Failed to fetch feed: HTTP {response.status_code}"
        
        feed = feedparser.parse(response.content)
        
        notes = []
        note_counter = 0
        
        for entry in feed.entries:
            date_str = entry.title.strip() # e.g. "June 16, 2026"
            link = entry.link
            
            # Format date to YYYY-MM-DD for sorting/filtering consistency if needed
            try:
                date_parsed = datetime.strptime(date_str, "%B %d, %Y").strftime("%Y-%m-%d")
            except Exception:
                date_parsed = ""
                
            # Content HTML
            content_html = ""
            if hasattr(entry, 'content') and entry.content:
                content_html = entry.content[0].value
            elif hasattr(entry, 'summary'):
                content_html = entry.summary
                
            soup = BeautifulSoup(content_html, 'html.parser')
            
            # Group entries by <h3> tag boundaries
            h3s = soup.find_all('h3')
            
            if not h3s:
                # Fallback: if no <h3> tags, treat whole entry as a generic announcement
                note_counter += 1
                notes.append({
                    'id': f"note-{date_parsed}-{note_counter}",
                    'date': date_str,
                    'date_parsed': date_parsed,
                    'type': 'Announcement',
                    'content': content_html,
                    'text': soup.get_text().strip(),
                    'link': link
                })
                continue
                
            for h3 in h3s:
                note_type = h3.get_text().strip()
                
                # Gather siblings until the next h3 tag
                content_parts = []
                sibling = h3.next_sibling
                while sibling and sibling.name != 'h3':
                    content_parts.append(str(sibling))
                    sibling = sibling.next_sibling
                    
                item_html = "".join(content_parts).strip()
                item_text = BeautifulSoup(item_html, 'html.parser').get_text().strip()
                
                note_counter += 1
                notes.append({
                    'id': f"note-{date_parsed}-{note_counter}",
                    'date': date_str,
                    'date_parsed': date_parsed,
                    'type': note_type,
                    'content': item_html,
                    'text': item_text,
                    'link': link
                })
                
        return notes, None
    except Exception as e:
        return None, str(e)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    notes, error = fetch_and_parse_notes()
    if error:
        return jsonify({'success': False, 'error': error}), 500
    return jsonify({'success': True, 'notes': notes})

if __name__ == '__main__':
    # Default port for Flask is 5000 (using 5001 due to macOS port conflicts)
    app.run(host='0.0.0.0', port=5001, debug=True)
