import requests
from bs4 import BeautifulSoup
import urllib3

# Disable warnings for self-signed certs if needed
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.5",
    "Referer": "https://www.google.com/"
}

def fetch_meta_data(url: str, timeout: int = 5):
    """
    Fetches the URL and extracts page title and meta description.
    Returns a dict: {"title": str, "description": str} (values can be empty string).
    """
    if not url.startswith('http'):
        url = 'https://' + url

    try:
        response = requests.get(url, headers=HEADERS, timeout=timeout, verify=False)
        response.raise_for_status()
        
        # Encoding detection
        if response.encoding is None:
            response.encoding = 'utf-8' # Fallback
            
        soup = BeautifulSoup(response.text, 'html.parser')
        
        # 1. Title
        title = ""
        if soup.title and soup.title.string:
            title = soup.title.string.strip()
            
        # 2. Description
        description = ""
        
        # Priority 1: <meta name="description">
        meta_desc = soup.find('meta', attrs={'name': 'description'}) or soup.find('meta', attrs={'name': 'Description'})
        if meta_desc and meta_desc.get('content'):
            description = meta_desc['content'].strip()
            
        # Priority 2: <meta property="og:description">
        if not description:
            og_desc = soup.find('meta', property='og:description')
            if og_desc and og_desc.get('content'):
                description = og_desc['content'].strip()
        
        # Priority 3: <meta name="twitter:description">
        if not description:
            tw_desc = soup.find('meta', attrs={'name': 'twitter:description'})
            if tw_desc and tw_desc.get('content'):
                description = tw_desc['content'].strip()

        return {
            "title": title,
            "description": description
        }

    except Exception as e:
        # print(f"Error fetching metadata for {url}: {e}")
        return {"title": "", "description": ""}
