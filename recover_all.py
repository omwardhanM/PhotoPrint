import json

transcript_path = "/home/om/.gemini/antigravity-ide/brain/01e4afe1-bd7c-4f44-90b5-c8b3e421572e/.system_generated/logs/transcript_full.jsonl"

files_to_recover = {
    "App.tsx": "File Path: `file:///home/om/Projects/A4-PDF/src/app/App.tsx`",
    "styles.css": "File Path: `file:///home/om/Projects/A4-PDF/src/app/styles.css`",
    "Upload.tsx": "File Path: `file:///home/om/Projects/A4-PDF/src/features/upload/Upload.tsx`",
    "Crop.tsx": "File Path: `file:///home/om/Projects/A4-PDF/src/features/crop/Crop.tsx`",
    "store.ts": "File Path: `file:///home/om/Projects/A4-PDF/src/app/store.ts`"
}

recovered = {k: False for k in files_to_recover}

def find_output(d, pattern):
    if isinstance(d, dict):
        for k, v in d.items():
            if isinstance(v, str) and pattern in v:
                return v
            res = find_output(v, pattern)
            if res: return res
    elif isinstance(d, list):
        for i in d:
            res = find_output(i, pattern)
            if res: return res
    return None

with open(transcript_path, 'r') as f:
    for line in f:
        try:
            data = json.loads(line)
            for fname, pattern in files_to_recover.items():
                if not recovered[fname] and pattern in line:
                    out_str = find_output(data, pattern)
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
                        
                        target_path = f"/home/om/Projects/A4-PDF/src/app/{fname}"
                        if fname == 'Upload.tsx': target_path = f"/home/om/Projects/A4-PDF/src/features/upload/{fname}"
                        if fname == 'Crop.tsx': target_path = f"/home/om/Projects/A4-PDF/src/features/crop/{fname}"
                        
                        with open(target_path, 'w') as out:
                            out.write('\n'.join(content_lines))
                        print(f"Recovered {fname}! {len(content_lines)} lines")
                        recovered[fname] = True
        except Exception as e:
            pass

