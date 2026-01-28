import requests
import concurrent.futures
import models
from database import SessionLocal
from urllib.parse import urlparse
import urllib3
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

def check_url_health(url: str):
    """Helper to check a single URL's health."""
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
        "Referer": "https://www.google.com/"
    }
    try:
        # 1. Initiate Request: 30s timeout, verify=False, with headers
        response = requests.get(
            url, 
            headers=headers, 
            timeout=30,  # Increased to 30s to tolerate slow sites
            allow_redirects=True, 
            verify=False
        )
        
        code = response.status_code
        content = response.text.lower()[:50000] # Check first 50k chars for perf
        
        # [New] Domain Integrity Check
        # If successfully reached (200 OK), but redirected to a completely different domain, treat as expired/hijacked.
        if response.history and code == 200:
            try:
                orig_netloc = urlparse(url).netloc.lower().replace("www.", "")
                final_netloc = urlparse(response.url).netloc.lower().replace("www.", "")
                
                # Check for mismatch
                # We allow:
                # 1. Exact match
                # 2. Subdomain match (one is suffix of other)
                # 3. Sibling Domain match (same SLD+TLD) - heuristic: last 2 parts match
                
                parts_orig = orig_netloc.split('.')
                parts_final = final_netloc.split('.')
                
                is_subdomain = (orig_netloc in final_netloc) or (final_netloc in orig_netloc)
                is_sibling = (len(parts_orig) >= 2 and len(parts_final) >= 2 and parts_orig[-2:] == parts_final[-2:])
                
                if not (orig_netloc == final_netloc or is_subdomain or is_sibling):
                     # Strict Rule: Domain changed completely -> Likely Dead/Hijacked
                     return False, code
            except:
                pass
        
        # [New] Soft Redirect Check (Meta/JS)
        # Some sites return 200 OK but then redirect via JS/Meta to a hijack site (e.g. 2345.com)
        if code == 200:
            import re
            # Check Meta Refresh
            # Matches: content="0; url=http..."
            meta_refresh = re.search(r'<meta[^>]*http-equiv=["\']refresh["\'][^>]*content=["\']\d*;\s*url=([^"\']+)["\']', content, re.IGNORECASE)
            
            # Check Simple JS Redirects
            js_redirect = re.search(r'window\.location(?:\.href)?\s*=\s*["\'](http[^"\']+)["\']', content, re.IGNORECASE)
            js_replace = re.search(r'window\.location\.replace\s*\(\s*["\'](http[^"\']+)["\']', content, re.IGNORECASE)

            target_url = None
            if meta_refresh: 
                target_url = meta_refresh.group(1)
            elif js_redirect: 
                target_url = js_redirect.group(1)
            elif js_replace: 
                target_url = js_replace.group(1)

            if target_url:
                try:
                    orig_netloc = urlparse(url).netloc.lower().replace("www.", "")
                    target_netloc = urlparse(target_url).netloc.lower().replace("www.", "")
                    
                    parts_orig = orig_netloc.split('.')
                    parts_target = target_netloc.split('.')
                    
                    is_subdomain = (orig_netloc in target_netloc) or (target_netloc in orig_netloc)
                    is_sibling = (len(parts_orig) >= 2 and len(parts_target) >= 2 and parts_orig[-2:] == parts_target[-2:])
                    
                    if not (orig_netloc == target_netloc or is_subdomain or is_sibling):
                         # Soft Redirect Resulted in Domain Mismatch -> Hijacked/Expired
                         return False, code
                except:
                    pass
        
        # 2. Define Keywords
        # Explicit Dead Indicators (Parked/Sale/Blocked) - Trumps 200 OK
        dead_keywords = [
            "buy this domain", 
            "domain for sale", 
            "this domain is available", 
            "domain expired", 
            "domain name is for sale",
            "sorry, you have been blocked",
            "you are unable to access"
        ]
        
        # Shield Indicators - Trumps 403/503
        shield_keywords = ["just a moment", "checking your browser", "security check", "ddos-guard"]
        
        # 3. Decision Logic - Content First
        
        # A. Check Content Flags
        is_dead_content = any(k in content for k in dead_keywords)
        is_shield_content = any(k in content for k in shield_keywords)
        
        if is_dead_content:
            # Even if 200 OK, if it's a parked page, it's dead
            return False, code
            
        elif is_shield_content:
            # Even if 403/503, if it's a shield, it's alive
            return True, code
            
        # B. Check Status Code (Content is neutral)
        elif code < 400:
            # 200-399 and no dead keywords -> Healthy
            return True, code
            
        elif code in [403, 503, 429, 405]:
            # Status is bad, but content didn't flag "blocked" or "shield"
            # Benefit of the doubt (Anti-bot rejection) -> Alive
            return True, code
            
        else:
            # 404, 500, 502 -> Usually Dead
            
            # [Soft 404 Check]
            # Some sites (SPAs/Misconfigured) return 404 but serve valid content.
            # We check the <title> tag. If it exists and doesn't explicitly look like an error, give benefit of doubt.
            if code == 404:
                try:
                    import re
                    title_match = re.search(r'<title>(.*?)</title>', content, re.IGNORECASE | re.DOTALL)
                    if title_match:
                        title_text = title_match.group(1).lower()
                        error_indicators = ["404", "not found", "error", "找不到", "页面不存在"]
                        
                        is_likely_error_page = any(indicator in title_text for indicator in error_indicators)
                        if not is_likely_error_page and len(content) > 500:
                            # Title exists, looks real, content is substantial -> Heuristic Alive
                            return True, code
                except:
                    pass

            return False, code
            
    except Exception as e:
        # Physical Failure (DNS, Timeout > 30s, Connection Refused)
        return False, 0

def process_health_check():
    """Background task to check all bookmarks."""
    print("Starting bookmark health check...")
    db = SessionLocal()
    try:
        bookmarks = db.query(models.Bookmark).all()
        
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
            # Map futures to bookmarks
            future_to_bm = {executor.submit(check_url_health, bm.url): bm for bm in bookmarks}
            
            for future in concurrent.futures.as_completed(future_to_bm):
                bm = future_to_bm[future]
                try:
                    is_healthy, status = future.result()
                    bm.is_healthy = is_healthy
                    bm.last_check_status = status
                    # Commit intermittently or all at once? All at once is fine for small/medium DB.
                except Exception as e:
                    print(f"Error processing result for {bm.url}: {e}")
        
        db.commit()
        print("Health check completed.")
    except Exception as e:
        print(f"Health check failed: {e}")
    finally:
        db.close()
