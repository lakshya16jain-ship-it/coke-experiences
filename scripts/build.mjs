// Assembles public/index.html from src/. Run: npm run build
import { readFileSync, writeFileSync } from 'node:fs';
const r = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = r('src/head.html')
  + '<style>' + r('src/styles.css') + r('src/brand.css') + '</style>\n<script src="firebase-config.js"></script>\n<script src="vendor/motion-11.18.2.js"></script>\n</head>\n<body>\n'
  + r('src/body.html')
  + '<script>\nconst CAMPUSES=' + JSON.stringify(JSON.parse(r('config/campuses.json')).campuses) + ';\n' + r('src/js/00-motion.js') + r('src/js/01-core.js') + r('src/js/02-map.js') + r('src/js/03-app.js') + '</script>\n</body>\n</html>\n';
writeFileSync(new URL('../public/index.html', import.meta.url), html);
console.log('public/index.html', (html.length / 1024).toFixed(0) + ' KB');
