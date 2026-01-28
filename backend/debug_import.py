from bs4 import BeautifulSoup

html = """<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="1710000000" LAST_MODIFIED="1710000000">Category_With_Desc</H3>
    <DD>Description_For_Category
    <DL><p>
        <DT><A HREF="http://example.com/1">Bookmark 1</A>
         <DD>Bookmark Desc 1
    </DL><p>
    
    <DT><H3 ADD_DATE="1710000000" LAST_MODIFIED="1710000000">Category_No_Desc</H3>
    <DL><p>
        <DT><A HREF="http://example.com/2">Bookmark 2</A>
    </DL><p>
</DL><p>
"""

print("Parsig HTML with 'html.parser'...")
soup = BeautifulSoup(html, "html.parser")
links = soup.find_all("a")

print(f"Found {len(links)} links")

for link in links:
    print(f"\n--- Processing: {link.get_text()} ---")
    parent_dl = link.find_parent("dl")
    if not parent_dl:
        print("FAIL: No Parent DL")
        continue

    print(f"Parent DL Name: {parent_dl.name}")
    print(f"Parent DL Parent: {parent_dl.parent.name if parent_dl.parent else 'None'}")
    
    # Simulate Logic
    target_node = None
    prev = parent_dl.find_previous_sibling()
    steps = 0
    while prev and prev.name not in ['h3', 'dt']:
        # print(f"  Skipping sibling: {prev.name if prev.name else 'String'} (Type: {type(prev)})")
        prev = prev.find_previous_sibling()
        steps += 1
    
    if prev:
        print(f"  Found Sibling: {prev.name}")
        target_node = prev
    else:
        print("  Sibling Search Failed (None)")
        # Sibling Strategy failed.
        
        # Parent Check
        if parent_dl.parent and parent_dl.parent.name == 'dt':
             print("  Found Parent DT (Nested)")
             target_node = parent_dl.parent
    
    if target_node:
        h3 = target_node if target_node.name == 'h3' else target_node.find('h3')
        if h3:
            print(f"  MATCH CATEGORY: {h3.get_text().strip()}")
            
            # Desc Logic
            desc_text = "None"
            # 1. Check sibling of H3
            dt_sibling = h3.find_next_sibling("dd")
            # 2. Check sibling of Target Node (DT)
            if not dt_sibling and target_node.name == 'dt':
                dt_sibling = target_node.find_next_sibling("dd")
            
            if dt_sibling:
                desc_text = dt_sibling.get_text().strip()
            print(f"  MATCH DESC: {desc_text}")
            
        else:
            print("  FAIL: Target found but no H3")
    else:
        print("  FAIL: No Target Node found")
