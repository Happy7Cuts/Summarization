import os

with open('mockup.html', 'r', encoding='utf-8') as f:
    html_content = f.read()

start_idx = html_content.find('<style>') + 7
end_idx = html_content.find('</style>')
css_content = html_content[start_idx:end_idx].strip()

with open('premium-theme.css', 'w', encoding='utf-8') as f:
    f.write(css_content)

with open('index.html', 'r', encoding='utf-8') as f:
    index_html = f.read()

index_html = index_html.replace(
    '<link rel="stylesheet" href="styles.css">',
    '<link rel="stylesheet" href="styles.css">\n    <link rel="stylesheet" href="premium-theme.css">'
)
# Make sure ambient glows are handled in React, so we don't need to put them in index.html body directly

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(index_html)
print("done")
