import requests
import base64
from urllib.parse import urlparse, urljoin
from bs4 import BeautifulSoup

def get_domain(url):
    try:
        parsed = urlparse(url)
        return f"{parsed.scheme}://{parsed.netloc}"
    except:
        return None

def fetch_url_base64(url, validate_image=True):
    """Fetch URL and return base64 string + mime type. Returns (None, None) on failure."""
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    try:
        response = requests.get(url, headers=headers, timeout=5, allow_redirects=True, verify=False) # verify=False for some intranet/self-signed
        
        if response.status_code == 200 and len(response.content) > 0:
            content_type = response.headers.get('Content-Type', '').lower()
            
            # Content-Type Validation
            if validate_image:
                if 'text' in content_type or 'html' in content_type or 'json' in content_type:
                    return None, None
            
            # Use detected content type or fallback
            mime = content_type if 'image' in content_type else 'image/png'
            if 'x-icon' in mime or 'vnd.microsoft.icon' in mime:
                 mime = 'image/x-icon' # Standardization
                 
            return base64.b64encode(response.content).decode('utf-8'), mime
            
    except Exception as e:
        # print(f"Fetch failed for {url}: {e}")
        pass
    return None, None

def extract_icon_from_html(url):
    """Parse the page to find <link rel='icon'>"""
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    try:
        response = requests.get(url, headers=headers, timeout=5, verify=False)
        if response.status_code == 200:
            soup = BeautifulSoup(response.text, 'html.parser')
            
            # Priority list for rel attributes
            rels = ['icon', 'shortcut icon', 'apple-touch-icon', 'apple-touch-icon-precomposed']
            
            for rel in rels:
                link = soup.find('link', rel=lambda x: x and rel in x.lower().split())
                if link and link.get('href'):
                    icon_url = link.get('href')
                    # Handle relative URLs
                    full_icon_url = urljoin(url, icon_url)
                    return full_icon_url
    except:
        pass
    return None

def get_base_domain(domain):
    parts = domain.split('.')
    if len(parts) > 2:
        return '.'.join(parts[-2:])
    return domain

def try_strategies_for_host(hostname, scheme="https"):
    """Attempt to fetch icon for a specific hostname using all strategies"""
    domain_root = f"{scheme}://{hostname}"
    
    # 1. Strategy A: Parse HTML
    try:
        html_icon_url = extract_icon_from_html(domain_root)
        if html_icon_url:
            b64, mime = fetch_url_base64(html_icon_url)
            if b64: return f"data:{mime};base64,{b64}"
    except:
        pass

    # 2. Strategy B: Google API
    google_url = f"https://www.google.com/s2/favicons?domain={hostname}&sz=128"
    b64, mime = fetch_url_base64(google_url, validate_image=True)
    if b64: return f"data:{mime};base64,{b64}"

    # 3. Strategy C: Root favicon.ico
    root_favicon = f"{domain_root}/favicon.ico"
    b64, mime = fetch_url_base64(root_favicon)
    if b64: return f"data:{mime};base64,{b64}"
    
    return None

def fetch_icon(url):
    if not url: return None
    
    try:
        parsed = urlparse(url)
        original_hostname = parsed.netloc
        scheme = parsed.scheme if parsed.scheme else "https"
    except:
        return None

    if not original_hostname: return None

    # Special Optimizations
    if 'taobao.com' in original_hostname: original_hostname = 'www.taobao.com'
    elif 'tmall.com' in original_hostname: original_hostname = 'www.tmall.com'
    elif 'jd.com' in original_hostname: original_hostname = 'www.jd.com'

    # Build list of candidate hosts to try
    candidates = []
    
    # 1. Original
    candidates.append(original_hostname)
    
    # 2. Base Domain logic
    base = get_base_domain(original_hostname)
    
    if base and base != original_hostname:
        # Try www.base
        candidates.append(f"www.{base}")
        # Try base
        candidates.append(base)
    
    # Remove duplicates while preserving order
    seen = set()
    unique_candidates = []
    for c in candidates:
        if c not in seen:
            unique_candidates.append(c)
            seen.add(c)
            
    # Iterate
    for host in unique_candidates:
        # print(f"Trying icon fetch for host: {host}")
        icon_data = try_strategies_for_host(host, scheme)
        if icon_data:
            return icon_data
            
    return None
