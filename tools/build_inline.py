from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
s=(root/'index.html').read_text(encoding='utf-8')
s=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (root/m[1]).read_text(encoding='utf-8')+'</style>',s)
s=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>',s)
(root/'play.html').write_text(s,encoding='utf-8',newline='\n')
