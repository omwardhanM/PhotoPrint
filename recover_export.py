import re

transcript_path = "/home/om/.gemini/antigravity-ide/brain/01e4afe1-bd7c-4f44-90b5-c8b3e421572e/.system_generated/logs/transcript_full.jsonl"

with open(transcript_path, 'r') as f:
    for line in f:
        if "File Path: `file:///home/om/Projects/A4-PDF/src/features/pdf/Export.tsx`" in line and len(line) > 15000:
            import json
            data = json.loads(line)
            # Find the string that contains the File Path
            
            def find_output(d):
                if isinstance(d, dict):
                    for k, v in d.items():
                        if isinstance(v, str) and "File Path: `file:///home/om/Projects/A4-PDF/src/features/pdf/Export.tsx`" in v:
                            return v
                        res = find_output(v)
                        if res: return res
                elif isinstance(d, list):
                    for i in d:
                        res = find_output(i)
                        if res: return res
                return None
            
            out_str = find_output(data)
            if out_str:
                lines = out_str.split('\n')
                content_lines = []
                for l in lines:
                    if ':' in l:
                        parts = l.split(':', 1)
                        if parts[0].strip().isdigit():
                            content = parts[1]
                            if content.startswith(' '):
                                content = content[1:]
                            content_lines.append(content)
                
                with open('/home/om/Projects/A4-PDF/src/features/pdf/Export.tsx', 'w') as out:
                    out.write('\n'.join(content_lines))
                print(f"Recovered Export.tsx! {len(content_lines)} lines")
            else:
                print("Could not find the output string inside JSON!")
            break
