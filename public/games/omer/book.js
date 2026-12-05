/* ---------- workbooks (the class's printed pages, solved on the tablet) ----------
   a page is a list of lines as written on paper: symbol names, numbers and + − = ?.
   v holds what each symbol is worth on that page. new pages and books go in BOOKS.
   the results go to the parents (OurTrip) with the snapshot, and as a PDF for the teacher */
const ICONS={
 cake:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M6 30h52c0 14-11 22-26 22S6 44 6 30z" fill="#c2410c"/><path d="M8 36h48c-2 5-5 8-9 10H17c-4-2-7-5-9-10z" fill="#fdba74"/><ellipse cx="32" cy="30" rx="26" ry="7" fill="#fed7aa"/><path d="M10 31c6 4 38 4 44 0" stroke="#ea580c" stroke-width="2" fill="none"/><circle cx="32" cy="18" r="4" fill="#dc2626"/></svg>',
 candleP:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="26" y="24" width="12" height="36" rx="3" fill="#db2777"/><rect x="26" y="24" width="4" height="36" fill="#f472b6"/><path d="M32 4c5 7 6 11 6 13a6 6 0 0 1-12 0c0-2 1-6 6-13z" fill="#f59e0b"/><path d="M32 11c2 3 3 5 3 6a3 3 0 0 1-6 0c0-1 1-3 3-6z" fill="#fde68a"/></svg>',
 candleO:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="26" y="24" width="12" height="36" rx="3" fill="#f59e0b"/><rect x="26" y="24" width="4" height="36" fill="#fcd34d"/><path d="M32 4c5 7 6 11 6 13a6 6 0 0 1-12 0c0-2 1-6 6-13z" fill="#ea580c"/><path d="M32 11c2 3 3 5 3 6a3 3 0 0 1-6 0c0-1 1-3 3-6z" fill="#fde68a"/></svg>',
 candleB:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="27" y="24" width="10" height="36" rx="2" fill="#0f766e"/><rect x="27" y="24" width="3" height="36" fill="#2dd4bf"/><path d="M32 4c5 7 6 11 6 13a6 6 0 0 1-12 0c0-2 1-6 6-13z" fill="#f59e0b"/><path d="M32 11c2 3 3 5 3 6a3 3 0 0 1-6 0c0-1 1-3 3-6z" fill="#fde68a"/></svg>',
 jug:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M24 8h16l-2 8c8 4 12 12 12 22 0 12-8 20-18 20S14 50 14 38c0-10 4-18 12-22z" fill="#dc2626"/><path d="M22 8h20l3-3H20z" fill="#b91c1c"/><path d="M44 20c10 0 12 14 2 20" stroke="#b91c1c" stroke-width="5" fill="none"/><path d="M20 30c-2 8 0 16 6 20" stroke="#f87171" stroke-width="3" fill="none"/></svg>',
 stack:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'+[50,42,34,26,18].map(y=>`<ellipse cx="32" cy="${y+4}" rx="22" ry="7" fill="#c2410c"/><ellipse cx="32" cy="${y}" rx="22" ry="7" fill="#fb923c"/><ellipse cx="32" cy="${y}" rx="14" ry="4" fill="#fdba74"/>`).join('')+'</svg>',
 menC:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke="#d97706" stroke-width="3" fill="none"><path d="M32 26v28M22 60h20M28 54h8"/>'+[6,12,18,24].map(r=>`<path d="M${32-r} 26c0 ${r*.9} ${r} ${r*.9} ${r} ${r*.9}s${r} 0 ${r}-${r*.9}"/>`).join('')+'</g>'+[8,14,20,26,32,38,44,50,56].map((x,i)=>`<rect x="${x-2}" y="${i===4?8:14}" width="4" height="12" fill="${['#dc2626','#2563eb','#16a34a','#f59e0b','#7c3aed','#f59e0b','#16a34a','#2563eb','#dc2626'][i]}"/><circle cx="${x}" cy="${i===4?5:11}" r="2" fill="#f59e0b"/>`).join('')+'</svg>',
 menB:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke="#2563eb" stroke-width="2.5" fill="none"><path d="M32 22v34M22 60h20M26 56c2-4 4-6 6-6s4 2 6 6"/>'+[6,12,18,24].map(r=>`<path d="M${32-r} 18c0 ${r*.9} ${r} ${r*1.1} ${r} ${r*1.1}s${r}-.2 ${r}-${r*1.1}"/>`).join('')+'</g>'+[8,14,20,26,32,38,44,50,56].map((x,i)=>`<path d="M${x} ${i===4?6:10}v${i===4?16:8}" stroke="#2563eb" stroke-width="2"/>`).join('')+'</svg>',
 dreidel:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-25 32 32)"><rect x="29" y="2" width="6" height="14" rx="2" fill="#c2410c"/><path d="M12 16h40v22L32 60 12 38z" fill="#ea580c"/><path d="M32 16h20v22L32 60z" fill="#c2410c"/><path d="M14 18h16v18H14z" fill="#fb923c"/><text x="22" y="33" font-size="16" font-weight="900" text-anchor="middle" fill="#fff" font-family="Arial">ש</text></g></svg>',
 oil:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M26 6h12v12c8 4 12 12 12 22 0 12-8 18-18 18S14 52 14 40c0-10 4-18 12-22z" fill="#e0f2fe" stroke="#0369a1" stroke-width="2.5"/><path d="M16 38c4-2 28-2 32 0 0 12-7 18-16 18S16 50 16 38z" fill="#eab308"/><path d="M38 12c8-2 10 6 6 10" stroke="#0369a1" stroke-width="2.5" fill="none"/><rect x="24" y="3" width="16" height="5" rx="2" fill="#0369a1"/></svg>',
 top:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-20 32 32)"><rect x="29" y="2" width="6" height="12" rx="2" fill="#f59e0b"/><path d="M8 26c0-8 11-12 24-12s24 4 24 12c0 10-12 22-24 34C20 48 8 36 8 26z" fill="#2563eb"/><path d="M9 24c4 4 42 4 46 0v5c-6 5-40 5-46 0z" fill="#dc2626"/><path d="M12 33c8 5 32 5 40 0l-3 5c-8 4-26 4-34 0z" fill="#fbbf24"/><path d="M18 42c6 3 22 3 28 0l-4 5c-6 2-14 2-20 0z" fill="#dc2626"/></g></svg>',
 gold:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><ellipse cx="38" cy="38" rx="20" ry="18" fill="#b45309"/><ellipse cx="36" cy="36" rx="20" ry="18" fill="#f59e0b"/><ellipse cx="36" cy="36" rx="13" ry="11" fill="none" stroke="#b45309" stroke-width="2"/><ellipse cx="24" cy="26" rx="18" ry="16" fill="#b45309"/><ellipse cx="22" cy="24" rx="18" ry="16" fill="#fbbf24"/><ellipse cx="22" cy="24" rx="11" ry="9" fill="none" stroke="#b45309" stroke-width="2"/></svg>',
 suf:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M4 40c0-16 12-26 28-26s28 10 28 26c0 10-12 14-28 14S4 50 4 40z" fill="#ea8a2e"/><path d="M8 30c6-10 42-10 48 0" stroke="#fde68a" stroke-width="5" stroke-dasharray="2 4" fill="none"/><circle cx="32" cy="14" r="5" fill="#dc2626"/><circle cx="22" cy="36" r="2" fill="#7c2d12"/><circle cx="42" cy="36" r="2" fill="#7c2d12"/><path d="M24 42c4 4 12 4 16 0" stroke="#7c2d12" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>',
 bottle:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="27" y="4" width="10" height="7" rx="1" fill="#eab308"/><path d="M28 11h8v9c5 3 7 7 7 12v26c0 2-1 3-3 3H24c-2 0-3-1-3-3V32c0-5 2-9 7-12z" fill="#5eada0"/><rect x="23" y="34" width="18" height="16" fill="#fde2e4"/><path d="M25 38l3 3 3-3 3 3 3-3 3 3M25 45l3 3 3-3 3 3 3-3 3 3" stroke="#e76f51" stroke-width="1.5" fill="none"/><path d="M22 54h20v4H22z" fill="#f4a261"/></svg>'};
/* the maze's toys: a picture each, from the device's emoji */
const EMO=ch=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><text x="32" y="50" font-size="46" text-anchor="middle">${ch}</text></svg>`;
Object.assign(ICONS,{doll:EMO('🪆'),duck:EMO('🐤'),puzzle:EMO('🧩'),ball:EMO('🏀'),teddy:EMO('🧸'),dino:EMO('🦖'),popit:EMO('🎈')});
/* a symbol inside a sentence ({dreidel}) is drawn in the game; the PDF writes its word */
const WORD={dreidel:'סְבִיבוֹן',menC:'חֲנוּכִּיָּה',suf:'סֻפְגָּנִיָּה'};
const BOOKS=[
 /* the class cards 2-7 */
 {id:'hanukkah',t:'חוברת חנוכה',ic:'menC',
  /* the cards carry no instruction; this one is ours */
  i:'כָּל צִיּוּר הוּא מִסְפָּר. מִצְאוּ אֶת הַמִּסְפָּר שֶׁבִּמְקוֹם סִימַן הַשְּׁאֵלָה.',pages:[
  {n:2,v:{cake:2,candleP:1},l:['cake=2','cake+cake+candleP=5','candleP+candleP=?','cake+candleP=?']},
  {n:3,v:{jug:4,stack:1},l:['jug=4','stack+jug=5','stack+stack+jug=?','jug+jug+stack=?']},
  {n:4,v:{cake:5,menC:2},l:['cake=5','menC+cake=7','menC+menC+cake=?','menC+1+cake=?']},
  {n:5,v:{dreidel:5,oil:4},l:['dreidel=5','dreidel+oil=9','dreidel+oil-dreidel=?','oil+oil-dreidel=?']},
  {n:6,v:{top:3,candleO:4,gold:1},l:['top=3','candleO+top+top=10','candleO+top-gold=6','candleO+gold+top=?']},
  {n:7,v:{suf:6,candleB:2,menB:1},l:['suf=6','candleB+suf=8','menB+candleB+candleB=5','suf+menB+menB=?']}]},
 /* the booklet "חוברת בנושא חנוכה - חשבון", numbered as its pages.
    light: light as many candles as the number (paper order, right to left)
    cmp: [symbol, left box, right box (null: he draws it)]   seq: [from, to, numbers given]
    men: the exercises on the candles, each goes to the arm of its result
    add: [candles there, the number to reach]   sudoku: g = given (. = empty), s = solution, digits index o */
 {id:'hanukkah-math',t:'חוברת חשבון חנוכה',ic:'menB',pages:[
  {n:2,k:'light',q:[8,6,7,9],h:'מַתְאִימִים כַּמּוּת לְמִסְפָּר',i:'הַדְלִיקוּ אֶת מִסְפַּר הַנֵּרוֹת הַמַּתְאִים לַמִּסְפָּר הַמּוֹפִיעַ בְּכָל חֲנוּכִּיָּה.'},
  {n:4,k:'cmp',q:[['suf',8,6],['dreidel',4,3],['jug',6,null],['candleO',6,6]],h:'מַשְׁוִים',i:'כִּתְבוּ מִסְפָּרִים לְפִי הַצִּיּוּרִים וּבַחֲרוּ אֶת הַמִּסְפָּר הַגָּדוֹל. אִם הַמִּסְפָּרִים שָׁוִים, בַּחֲרוּ אֶת הַסִּימָן =.'},
  {n:6,k:'seq',q:[[0,10,[2,6]],[0,10,[3,9]]],h:'רֶצֶף הַמִּסְפָּרִים',i:'הַשְׁלִימוּ מִסְפָּרִים בְּרֶצֶף.'},
  {n:7,k:'men',q:['3+3','1+3','9-4','0+2','4+4','10-9','10-7','3+4'],h:'חֲנוּכִּיָּה שֶׁל תַּרְגִּילִים',i:'הַעֲבִירוּ אֶת הַתַּרְגִּילִים לִמְקוֹמָם הַנָּכוֹן בַּחֲנוּכִּיָּה.'},
  {n:9,k:'add',q:[[5,6],[2,5],[0,2],[5,7],[4,8],[4,9]],h:'הַשְׁלֵם לְ-',i:'הוֹסִיפוּ נֵרוֹת לְכָל חֲנוּכִּיָּה, כָּךְ שֶׁמִּסְפַּר הַנֵּרוֹת בַּחֲנוּכִּיָּה יַתְאִים לַסִּפְרָה הָרְשׁוּמָה לְיָדָהּ.'},
  {n:11,k:'sudoku',o:['jug','candleP','dreidel','menC'],g:['0..1','1203','.01.','2.3.'],s:['0321','1203','3012','2130'],
   /* the sheet has only its title; the rule is ours */
   h:'סוּדוֹקוּ תְּמוּנוֹת',i:'בְּכָל שׁוּרָה, בְּכָל טוּר וּבְכָל רִבּוּעַ - כָּל תְּמוּנָה מוֹפִיעָה פַּעַם אַחַת.'}]},
 /* the booklet "חוברת חנוכה - כיתות א'" (reading and math), numbered as its pages.
    read: a story and questions [question, choices, the right one] (open questions on paper; the choices are ours)
    pairs: words, and the pairs to join   aloud: cards he reads to a parent   count: a picture [symbol, x, y] and what to count
    pick: the symbols, the right ones (the maze: only Hanukkah things)   instructions marked "ours" are not on the paper */
 {id:'hanukkah-a',t:'חוברת חנוכה - כיתות א׳',ic:'suf',pages:[
  {n:2,k:'read',h:'כַּד קָטָן',i:'קִרְאוּ אֶת הַסִּפּוּר וְעִנּוּ עַל הַשְּׁאֵלוֹת.'/*ours*/,pic:'jug',
   story:['אַבָּא שֶׁל נָדָב קָנָה מַתָּנָה.','נָדָב שָׁאַל: אַבָּא, מָה הַמַּתָּנָה?','אַבָּא אָמַר: כַּד קָטָן.','נָדָב רָקַד וְשָׁר:','כַּד קָטָן, כַּד קָטָן.'],
   x:[['מִי קָנָה מַתָּנָה לְנָדָב?',['אַבָּא','אִמָּא','סַבְתָּא'],0],['מָה הָיְתָה הַמַּתָּנָה?',['סְבִיבוֹן','כַּד קָטָן','סֻפְגָּנִיָּה'],1]]},
  {n:3,k:'read',h:'הַמַּתָּנָה שֶׁל חָנָן',i:'סַמְּנוּ לְכָל מִשְׁפָּט: נָכוֹן אוֹ לֹא נָכוֹן לְפִי הַסִּפּוּר.',
   story:['סַבְתָּא קָנְתָה לְחָנָן {dreidel}.','הַ{dreidel} אָבַד.','יַלְדָּה אַחַת רָאֲתָה','אֶת הַ{dreidel} שֶׁל חָנָן.','הַיַּלְדָּה נָתְנָה לְחָנָן','אֶת הַ{dreidel}.'],
   x:[['הָאַרְנָב שֶׁל חָנָן אָבַד.',['נָכוֹן','לֹא נָכוֹן'],1],['הַ{dreidel} שֶׁל חָנָן אָבַד.',['נָכוֹן','לֹא נָכוֹן'],0],
      ['יַלְדָּה אַחַת רָאֲתָה {menC}.',['נָכוֹן','לֹא נָכוֹן'],1],['הַיַּלְדָּה נָתְנָה לְחָנָן אֶת הַ{dreidel}.',['נָכוֹן','לֹא נָכוֹן'],0]]},
  {n:4,k:'pairs',h:'מִלִּים נִרְדָּפוֹת',i:'צִבְעוּ זוּגוֹת מִלִּים נִרְדָּפוֹת בְּצֶבַע זֵהֶה.',
   w:['מְעַט','חֹפֶשׁ','דְּרוֹר','זָעִיר','קָטָן','מָעוֹת','כֶּסֶף','לַפִּיד','פֶּלֶא','זִיו','שִׂמְחָה','אֲבוּקָה','נֵס','אוֹרָה','קְצָת','אוֹר'],
   p:[['דְּרוֹר','חֹפֶשׁ'],['מְעַט','קְצָת'],['זָעִיר','קָטָן'],['מָעוֹת','כֶּסֶף'],['לַפִּיד','אֲבוּקָה'],['פֶּלֶא','נֵס'],['זִיו','אוֹר'],['שִׂמְחָה','אוֹרָה']]},
  {n:5,k:'pairs',h:'הֲפָכִים',i:'צִבְעוּ הֲפָכִים בְּאוֹתוֹ הַצֶּבַע.',
   w:['צַר','נָתַן','דָּלַק','קַר','חָלָשׁ','כָּבָה','יָשַׁב','חָזָק','חָם','רָחָב','עָמַד','לָקַח'],
   p:[['דָּלַק','כָּבָה'],['נָתַן','לָקַח'],['צַר','רָחָב'],['קַר','חָם'],['חָלָשׁ','חָזָק'],['יָשַׁב','עָמַד']]},
  {n:6,k:'aloud',h:'תִּרְגּוּל קְרִיאָה',i:'קְרָא כָּל כַּרְטִיס בְּקוֹל לְאַבָּא אוֹ לְאִמָּא.'/*ours*/,
   q:['אַבָּא קָנָה לְנָדָב {suf}','הַחַיָּל בָּא לַחַג','אַיָּלָה שָׁרָה וְרָקְדָה','שַׁחַר רָאָה אֶת דָּנָה','בָּרָק רָאָה {menC}','דָּן נָתַן לְתָמָר {dreidel}']},
  {n:7,k:'count',h:'מְנִיַּת פְּרִיטִים',i:'מְנוּ אֶת הַפְּרִיטִים וְכִתְבוּ אֶת הַמִּסְפָּר הַמַּתְאִים.'/*ours, as in the other booklet*/,
   q:['candleO','menC','dreidel','jug','bottle','suf'],
   scene:[['menC',8,9],['suf',24,7],['dreidel',38,9],['menC',52,9],['bottle',66,11],['suf',79,10],['dreidel',93,9],
    ['dreidel',7,26],['jug',23,23],['bottle',38,30],['suf',51,32],['jug',70,30],['suf',84,25],['bottle',94,36],
    ['bottle',10,43],['menC',23,41],['dreidel',46,50],['suf',60,46],['menC',81,43],
    ['jug',13,62],['suf',31,56],['menC',61,62],['bottle',75,63],['dreidel',94,56],
    ['menC',33,72],['suf',47,70],['menC',90,72],['suf',10,77],['dreidel',63,78],
    ['menC',8,91],['bottle',23,89],['suf',35,89],['bottle',50,90],['suf',64,93],['bottle',77,89],['jug',92,90]]},
  {n:8,k:'eq',v:{},h:'חִבּוּר וְחִסּוּר',i:'פִּתְרוּ אֶת הַתַּרְגִּילִים.'/*ours*/,
   l:['3*dreidel-2*dreidel=?','4*menC-4*menC=?','5*jug-3*jug=?','4*suf-2*suf=?','2*dreidel+3*dreidel=?','3*menC+4*menC=?']},
  {n:9,k:'eq',v:{},nl:1,h:'חִבּוּר וְחִסּוּר',i:'פִּתְרוּ אֶת הַתַּרְגִּילִים.'/*ours*/,
   l:['10-8=?','8+2=?','4+3=?','10-5=?','10-7=?','7+1=?','8-3=?','3+6=?','5+5=?','1+5=?','4+4=?','0+9=?','10-9=?','9+1=?','9-8=?','9-3=?']},
  {n:10,k:'pick',h:'מָבוֹךְ',i:'הַיַּלְדָּה עוֹבֶרֶת רַק דֶּרֶךְ פְּרִיטִים הַשַּׁיָּכִים לַחֲנוּכָּה. בַּחֲרוּ אֶת הַפְּרִיטִים שֶׁל חֲנוּכָּה.',
   o:['doll','suf','ball','duck','puzzle','menC','candleO','teddy','popit','dreidel','dino'],yes:[1,5,6,9]},
  {n:11,k:'read',h:'כַּד קָטָן',i:'קִרְאוּ אֶת הַסִּפּוּר וְעִנּוּ עַל הַשְּׁאֵלוֹת.'/*ours*/,pic:'jug',
   story:['אִמָּא שֶׁל מִירִי קָנְתָה לָהּ מַתָּנָה.','מִירִי שָׁאֲלָה: אִמָּא, מָה הַמַּתָּנָה?','אִמָּא אָמְרָה: כַּד קָטָן.','מִירִי רָקְדָה וְשָׁרָה:','כַּד קָטָן, כַּד קָטָן.'],
   x:[['מִי קָנְתָה מַתָּנָה לְמִירִי?',['סַבְתָּא','אַבָּא','אִמָּא'],2],['מָה הָיְתָה הַמַּתָּנָה?',['כַּד קָטָן','חֲנוּכִּיָּה','סְבִיבוֹן'],0]]},
  {n:12,k:'read',h:'הַלְּבִיבָה',i:'קִרְאוּ אֶת הַסִּפּוּר וְעִנּוּ עַל הַשְּׁאֵלוֹת.'/*ours*/,
   story:['אִמָּא טִגְּנָה לְבִיבָה.','אִמָּא קָרְאָה לְעָמִית.','עָמִית בָּא וְשָׁאַל אֶת אִמָּא:','מָה קָרָה?','אִמָּא אָמְרָה: קַח לְבִיבָה!','עָמִית טָעַם אֶת הַלְּבִיבָה וְאָמַר:','הַלְּבִיבָה חַמָּה וּטְעִימָה'],
   x:[['מָה טִגְּנָה אִמָּא?',['סֻפְגָּנִיָּה','לְבִיבָה','חֲבִיתָה'],1],['מָה אִמָּא אָמְרָה?',['קַח לְבִיבָה!','מָה קָרָה?','כַּד קָטָן.'],0],
      ['הַאִם הַלְּבִיבָה הָיְתָה טְעִימָה לְעָמִית?',['לֹא','כֵּן'],1]]}]}];
const iconUrl=id=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(ICONS[id]);
/* "a+b-c=?" -> tokens and the answer */
function bookLine(line,v){
 const [left,right]=line.split('='),tok=left.match(/\d+\*[a-zA-Z]+|[a-zA-Z]+|\d+|[+-]/g);
 let sum=0,sign=1;tok.forEach(t=>{const g=/^(\d+)\*([a-zA-Z]+)$/.exec(t);if(t==='+')sign=1;else if(t==='-')sign=-1;else sum+=sign*(g?+g[1]*(v[g[2]]||1):/^\d+$/.test(t)?+t:v[t])});
 return{tok,right,ans:sum}}
/* every page as rows of tokens, as the PDF draws them: a number, a symbol, "3*sym" (a group),
   + - =, and the places he answers: "?" a number, "?s" which side is bigger (1 left, 2 right, 3 equal),
   "?i" a symbol of pg.o. slots: the answers in the order he gives them, k = their key in the saved state */
function bookRows(pg,rec){
 rec=rec||{};const rows=[],slots=[];let k=0;
 const nr=()=>rows.push([])-1,add=(r,...t)=>rows[r].push(...t);
 const ask=(r,ty,ans,key)=>{slots.push({k:key===undefined?k++:key,r,j:rows[r].length,ans,ty});rows[r].push(ty)};
 const K=pg.k||'eq';
 if(K==='eq')pg.l.forEach((l,i)=>{const x=bookLine(l,pg.v),r=nr();add(r,...x.tok,'=');if(x.right==='?')ask(r,'?',x.ans,i);else add(r,x.right)});
 if(K==='light')pg.q.forEach(n=>{const r=nr();add(r,'menC',String(n),'=');ask(r,'?',n)});
 if(K==='add')pg.q.forEach(([h,t])=>{const r=nr();if(h)add(r,h+'*candleO','+');ask(r,'?',t-h);add(r,'=',String(t))});
 if(K==='men')pg.q.forEach(e=>{const r=nr();add(r,...e.match(/\d+|[+-]/g),'=');ask(r,'?',bookLine(e,{}).ans)});
 if(K==='seq')pg.q.forEach(([a,b,show])=>{const r=nr();for(let i=a;i<=b;i++){if(show.includes(i))add(r,String(i));else ask(r,'?',i)}});
 if(K==='cmp')pg.q.forEach(([s,L,R],i)=>{const r=nr(),d=R===null?((rec.d||{})[i]||0):R,base=k;k+=3;
  /* he answers right to left, as on paper: the right count, the left count, then which is bigger */
  add(r,L+'*'+s);ask(r,'?',L,base+1);ask(r,'?s',L>d?1:L<d?2:3,base+2);ask(r,'?',d,base);add(r,d+'*'+s)});
 if(K==='count')pg.q.forEach(sy=>{const r=nr();add(r,sy,'=');ask(r,'?',pg.scene.filter(x=>x[0]===sy).length)});
 if(K==='pick')[pg.o.slice(0,6),pg.o.slice(6)].forEach((part,pi)=>{const r=nr();part.forEach((sy,j)=>{add(r,sy);ask(r,'?b',pg.yes.includes(pi*6+j)?1:0)})});
 const xq=(q,o,ans)=>slots.push({k:k++,r:-1,j:slots.filter(s=>s.r<0).length,ans,ty:'x',q,o});
 if(K==='read')pg.x.forEach(([q,o,a])=>xq(q,o,a));
 if(K==='pairs')pg.p.forEach(([a,b])=>xq(a,pg.w,pg.w.indexOf(b)));
 if(K==='aloud')pg.q.forEach(q=>xq(q,['קָרָא יָפֶה','עוֹד פַּעַם'],0));
 if(K==='sudoku')pg.s.forEach((line,ri)=>{const r=nr();[...line].forEach((c,ci)=>{if(pg.g[ri][ci]==='.')ask(r,'?i',+c);else add(r,pg.o[+c])})});
 slots.sort((a,b)=>a.k-b.k);
 return{rows,slots}}
const bookState=id=>{S.book=S.book||{};return S.book[id]=S.book[id]||{p:{},done:''}};
const pageDone=(b,pg)=>{const r=bookState(b.id).p[pg.n];return !!r&&bookRows(pg,r).slots.every(s=>r[s.k]&&r[s.k].ok)};
const TRIES=3; /* after 3 wrong answers the answer is shown */
function bookHome(bi){
 const b=BOOKS[bi],all=b.pages.every(pg=>pageDone(b,pg));
 const mini=pg=>{const K=pg.k||'eq';
  if(K==='eq'){const x=bookLine(pg.l[0],pg.v),t0=x.tok[0],g=/^\d+\*([a-zA-Z]+)$/.exec(t0);
   if(ICONS[t0]&&x.right!=='?')return `<span class="eq"><img class="bi" src="${iconUrl(t0)}" alt="">=${x.right}</span>`;
   return `<span class="eq">${g?`<img class="bi" src="${iconUrl(g[1])}" alt="">`:''} ${pg.l[0].replace(/\d+\*[a-zA-Z]+/g,'').replace(/[a-zA-Z]/g,'').slice(0,8)}</span>`}
  const ic={light:'menC',add:'candleO',men:'menB',cmp:'suf',sudoku:'dreidel',count:'bottle',pick:'teddy',read:pg.pic}[K],tx={light:K==='light'?pg.q[0]:'',add:'+',men:'1-8',cmp:'&gt; = &lt;',seq:'1 2 3',sudoku:'4×4',read:'📖',pairs:'🎨',aloud:'🗣️',count:'?',pick:'✔️'}[K];
  return `<span class="eq">${ic?`<img class="bi" src="${iconUrl(ic)}" alt="">`:''} ${tx}</span>`};
 view(`<div class="top"><button class="icon" id="hub" aria-label="הביתה">🏠</button><h1><img class="bi big2" src="${iconUrl(b.ic)}" alt=""></h1><span></span></div>
 <div class="map">${b.pages.map((pg,i)=>`<button class="st" data-i="${i}"><span class="ic">${pageDone(b,pg)?'✅':pg.n}</span>${mini(pg)}</button>`).join('')}</div>
 ${all?`<div class="row"><button class="main icon" id="fin" aria-label="סיום">🏁</button></div>`:''}`);
 on('.st',e=>bookPage(bi,+e.dataset.i));on('#hub',home);on('#fin',()=>bookFinish(bi))}
const PAD=[1,2,3,4,5,6,7,8,9,'⌫',0,'✓'];
function bookPage(bi,pi){
 const b=BOOKS[bi],pg=b.pages[pi],K=pg.k||'eq',st=bookState(b.id),rec=st.p[pg.n]=st.p[pg.n]||{};
 const model=()=>bookRows(pg,rec),done=k=>!!(rec[k]&&rec[k].ok),firstOpen=()=>{const s=model().slots.find(x=>!done(x.k));return s&&s.k};
 let cur=firstOpen(),typed='',locked=false,lit=[],first=null,picked=new Set();
 const ht=t=>t.replace(/\{([a-zA-Z]+)\}/g,(m,id)=>ICONS[id]?`<img class="bi" src="${iconUrl(id)}" alt="">`:'');
 const COLORS=['#fca5a5','#93c5fd','#86efac','#fde047','#c4b5fd','#fdba74','#67e8f9','#f9a8d4'];
 view(`<div class="top hdr"><button class="icon" id="back" aria-label="לחוברת">📒</button><span class="ic">${pg.n}</span><span></span></div>
 <div class="play"><div class="card">${pg.h||pg.i||b.i?`<div class="ins prn">${pg.h?`<b>${pg.h}</b>`:''}<span>${pg.i||b.i}</span></div>`:''}<div class="msg" id="msg"></div><div id="sheet" class="sheet k-${K}"></div></div><div id="pad"></div></div>`);
 on('#back',()=>bookHome(bi));
 const img=(id,c='bi')=>`<img class="${c}" src="${iconUrl(id)}" alt="">`;
 const sym=t=>{const g=/^(\d+)\*([a-zA-Z]+)$/.exec(t);
  if(g)return `<span class="grp">${img(g[2]).repeat(+g[1])}</span>`;
  return /^[a-zA-Z]+$/.test(t)?img(t):`<b>${t==='-'?'−':t}</b>`};
 const slotAt=(m,r,j)=>m.slots.find(s=>s.r===r&&s.j===j);
 const shown=s=>s.ty==='?i'?img(pg.o[s.ans]):s.ans;
 const box=s=>{const a=rec[s.k];
  if(a&&a.ok)return `<span class="box ${a.t.length===1&&a.t[0]===s.ans?'good':'shown'}">${shown(s)}</span>`;
  return `<button class="box ${s.k===cur?'sel':''}" data-s="${s.k}">${s.k===cur&&typed?typed:'&nbsp;'}</button>`};
 const line=(m,r,cls='ln')=>`<div class="${cls}">${m.rows[r].map((t,j)=>t[0]==='?'?box(slotAt(m,r,j)):sym(t)).join('')}</div>`;
 function draw(){
  const m=model(),s=m.slots.find(x=>x.k===cur);let h='',pad='';
  if(K==='eq'||K==='seq')h=m.rows.map((_,r)=>line(m,r,K==='seq'?'ln drops':'ln')).join('');
  if(K==='sudoku')h=`<div class="sud">${m.rows.map((row,r)=>row.map((t,j)=>`<div class="cell">${t[0]==='?'?box(slotAt(m,r,j)):img(t)}</div>`).join('')).join('')}</div>`;
  if(K==='cmp')h=pg.q.map(([sy,L,R],i)=>{
   const row=m.rows[i],sg=slotAt(m,i,2),sa=rec[sg.k],drawing=R===null&&!done(sg.k-2),d=R===null?((rec.d||{})[i]||0):R;
   const pick=sg.k===cur,won=sa&&sa.ok?sg.ans:0;
   const card=(side,n,slot)=>`<div class="cbox ${won===side?'won':''} ${pick?'pick':''}" ${pick?`data-side="${side}"`:''} ${drawing&&side===2?'data-draw':''}>
     <span class="grp">${img(sy).repeat(n)}</span>${box(slot)}</div>`;
   return `<div class="cmpr">${card(1,L,slotAt(m,i,1))}<div class="mid">${pick?'<button class="box sel" data-side="3">=</button>':won===3?'<b>=</b>':''}</div>${card(2,d,slotAt(m,i,3))}
    ${drawing?'<button class="undo" data-undo aria-label="מחיקה">↩</button>':''}</div>`}).join('');
  if(K==='light'||K==='add'){
   const qi=m.slots.findIndex(x=>x.k===cur),q=pg.q[qi<0?0:qi],have=K==='add'?q[0]:0,target=K==='add'?q[1]:q;
   h=`<div class="steps">${m.slots.map(x=>done(x.k)?'✅':x.k===cur?'🕎':'⬜').join('')}</div>`+(s?`<div class="meno"><div class="cands">${Array.from({length:9},(_,c)=>{
     const fixed=c<have,on=fixed||lit[c];
     return `<button class="cand ${on?'on':''} ${fixed?'fixed':''} ${K==='light'&&c===4?'tall':''}" ${fixed?'disabled':`data-c="${c}"`} aria-label="${c+1}"><i></i></button>`}).join('')}</div>
     <div class="arms"></div><div class="num">${target}</div></div>`:'');
   if(s)pad=`<button class="main icon" id="ok" aria-label="✓">✓</button>`}
  if(K==='men'){
   const placed={};m.slots.forEach((x,i)=>{if(done(x.k))placed[x.ans]=pg.q[i]});
   h=`<div class="holders">${[1,2,3,4,'*',5,6,7,8].map(n=>n==='*'?'<div class="hold sh"><i></i></div>':
     `<button class="hold ${placed[n]?'full':''}" ${s&&!placed[n]?`data-h="${n}"`:''}><b>${n}</b>${placed[n]?`<span class="ex">${placed[n]}</span>`:''}</button>`).join('')}</div>
    <div class="exs">${m.slots.map((x,i)=>done(x.k)?'':`<button class="exc ${x.k===cur?'sel':''}" data-x="${x.k}"><span class="ex">${pg.q[i]}</span></button>`).join('')}</div>`}
  if(K==='eq'&&pg.nl)h=`<div class="nl">${Array.from({length:11},(_,i)=>`<span>${i}</span>`).join('')}</div>`+`<div class="${pg.l.length>8?'cols':''}">${h}</div>`;
  if(K==='count')h=`<div class="scene">${pg.scene.map(([sy,x,y])=>`<img class="bi" style="left:${x}%;top:${y}%" src="${iconUrl(sy)}" alt="">`).join('')}</div><div class="cols">${m.rows.map((_,r)=>line(m,r)).join('')}</div>`;
  const xs=m.slots.filter(x=>x.r<0);
  const optBtn=(x,oi,txt)=>{const a=rec[x.k];if(a&&a.ok)return oi===x.ans?`<span class="opt ${a.t.length===1&&a.t[0]===x.ans?'good':'shown'}">${txt}</span>`:'';
   return `<button class="opt" ${x.k===cur?`data-xo="${oi}"`:`data-xs="${x.k}"`}>${txt}</button>`};
  if(K==='read')h=`<div class="story prn">${pg.pic?`<img class="bi pic" src="${iconUrl(pg.pic)}" alt="">`:''}${pg.story.map(l=>`<p>${ht(l)}</p>`).join('')}</div>`+
   xs.map(x=>`<div class="xq prn ${x.k===cur?'sel':''}"><div class="q">${ht(x.q)}</div><div class="opts">${x.o.map((o,oi)=>optBtn(x,oi,ht(o))).join('')}</div></div>`).join('');
  if(K==='aloud'){h=`<div class="steps">${xs.map(x=>done(x.k)?'✅':x.k===cur?'🗣️':'⬜').join('')}</div>`;
   if(s)h+=`<div class="card1 prn sel">${ht(s.q)}</div><div class="par"><button class="main" data-xo="0">👪 ✅ קָרָא יָפֶה</button><button data-xo="1">👪 🔁 עוֹד פַּעַם</button></div>`}
  if(K==='pairs'){const pairOf=w=>pg.p.findIndex(([a,b])=>a===pg.w[w]||b===pg.w[w]);
   h=`<div class="words prn">${pg.w.map((w,i)=>{const pi=pairOf(i),x=xs[pi],ok=done(x.k);
    return `<button class="word ${first===i?'sel':''}" ${ok?'disabled':`data-w="${i}"`} style="${ok?`background:${COLORS[pi%8]}`:''}">${w}</button>`}).join('')}</div>`}
  if(K==='pick'){h=`<div class="picks">${pg.o.map((o,i)=>{const x=m.slots[i],a=rec[x.k],ok=a&&a.ok;
    return `<button class="pk ${ok?(x.ans?'yes':'no'):picked.has(i)?'on':''}" ${ok?'disabled':`data-p="${i}"`}><img class="bi" src="${iconUrl(o)}" alt=""></button>`}).join('')}</div>`;
   if(m.slots.some(x=>!done(x.k)))pad=`<button class="main icon" id="pok" aria-label="✓">✓</button>`}
  if(s&&s.ty==='?'&&(K==='eq'||K==='seq'||K==='cmp'||K==='count'))pad=`<div class="pad">${PAD.map(k=>`<button data-k="${k}" class="${k==='✓'?'main':''}" aria-label="${k}">${k}</button>`).join('')}</div>`;
  if(s&&s.ty==='?i')pad=`<div class="row">${pg.o.map((o,i)=>`<button class="icon" data-o="${i}">${img(o,'bi big2')}</button>`).join('')}</div>`;
  $('#sheet').innerHTML=h;$('#pad').innerHTML=pad;
  on('#sheet [data-s]',e=>{if(locked)return;const k=+e.dataset.s,x=model().slots.find(y=>y.k===k);
   if(x&&K==='cmp'&&x.ty==='?'&&x.j===3&&pg.q[x.r][2]===null&&!((rec.d||{})[x.r]))return;cur=k;typed='';draw()});
  on('#pad [data-k]',e=>press(e.dataset.k));
  on('#pad [data-o]',e=>submit(+e.dataset.o));
  on('#sheet [data-side]',e=>submit(+e.dataset.side));
  on('#sheet [data-draw]',e=>{const i=[...document.querySelectorAll('.cmpr')].indexOf(e.closest('.cmpr'));rec.d=rec.d||{};rec.d[i]=Math.min(9,(rec.d[i]||0)+1);save();draw()});
  on('#sheet [data-undo]',e=>{const i=[...document.querySelectorAll('.cmpr')].indexOf(e.closest('.cmpr'));rec.d=rec.d||{};rec.d[i]=Math.max(0,(rec.d[i]||0)-1);save();draw()});
  on('#sheet [data-c]',e=>{lit[+e.dataset.c]=!lit[+e.dataset.c];draw()});
  on('#ok',()=>submit(lit.filter(Boolean).length));
  on('#sheet [data-x]',e=>{cur=+e.dataset.x;draw()});
  on('#sheet [data-h]',e=>submit(+e.dataset.h));
  on('#sheet [data-xo]',e=>submit(+e.dataset.xo));
  on('#sheet [data-xs]',e=>{cur=+e.dataset.xs;draw()});
  on('#sheet [data-w]',e=>{const w=+e.dataset.w;if(first===null||first===w){first=first===w?null:w;return draw()}
   const pi=pg.p.findIndex(([a,b])=>a===pg.w[first]||b===pg.w[first]),[a,b]=pg.p[pi],partner=pg.w[first]===a?b:a,x=model().slots.filter(y=>y.r<0)[pi];
   cur=x.k;const v=pg.w[w]===partner?x.ans:w;first=null;submit(v)});
  on('#sheet [data-p]',e=>{const i=+e.dataset.p;picked.has(i)?picked.delete(i):picked.add(i);draw()});
  on('#pok',pickSubmit)}
 /* the maze page: every thing he marked (or left) is an answer; the right ones stay, the rest he tries again */
 function pickSubmit(){
  if(locked)return;const d=new Date().toLocaleDateString('sv'),day=S.days[d]=S.days[d]||[0,0];let bad=0;
  model().slots.forEach((x,i)=>{if(done(x.k))return;const a=rec[x.k]=rec[x.k]||{t:[],ok:false},v=picked.has(i)?1:0;
   a.t.push(v);if(a.t.length===1)day[0]++;
   if(v===x.ans){a.ok=true;if(a.t.length===1)day[1]++}else if(a.t.length>=TRIES)a.ok=true;else bad++});
  save();picked=new Set();
  if(bad){beep(false);$('#msg').textContent='🤔';draw();return}
  beep(true);$('#msg').textContent='🎉';cur=undefined;draw();locked=true;setTimeout(()=>{if($('#sheet'))bookHome(bi)},1600)}
 function submit(v){
  const s=model().slots.find(x=>x.k===cur);if(locked||!s)return;
  const a=rec[cur]=rec[cur]||{t:[],ok:false},d=new Date().toLocaleDateString('sv'),day=S.days[d]=S.days[d]||[0,0];
  a.t.push(v);if(a.t.length===1)day[0]++;
  if(v===s.ans){a.ok=true;if(a.t.length===1)day[1]++;beep(true);$('#msg').textContent=['🎉','⭐','🙌','💫'][rnd(4)]}
  else if(a.t.length>=TRIES){a.ok=true;beep(false);$('#msg').textContent='👀'}
  else{beep(false);$('#msg').textContent='🤔';typed='';save();draw();
   const el=$('#sheet .sel')||$('#sheet .meno');if(el){el.classList.add('bad');setTimeout(()=>el.isConnected&&el.classList.remove('bad'),500)}return}
  save();typed='';lit=[];cur=firstOpen();draw();
  if(cur===undefined){locked=true;setTimeout(()=>{if($('#sheet'))bookHome(bi)},1600)}}
 function press(k){
  if(locked||cur===undefined||!$('#sheet'))return;
  if(k==='✓'){if(typed)submit(+typed);return}
  typed=k==='⌫'?typed.slice(0,-1):typed.length<2?typed+k:typed;draw()}
 document.onkeydown=e=>{const s=model().slots.find(x=>x.k===cur);if(!s||s.ty!=='?'||!$('#pad .pad'))return;
  if(/^\d$/.test(e.key))press(e.key);else if(e.key==='Enter'){e.preventDefault();press('✓')}else if(e.key==='Backspace')press('⌫')};
 draw()}
/* what the parents and the teacher see: every row as on paper, and per answer place every answer he gave */
function bookResult(b){
 const st=bookState(b.id);let first=0,total=0;
 const pages=b.pages.map(pg=>{const rec=st.p[pg.n]||{},{rows,slots}=bookRows(pg,rec),a=rows.map(()=>[]);
  const words=t=>t.replace(/\{([a-zA-Z]+)\}/g,(m,id)=>WORD[id]||''),x=[];
  slots.slice().sort((p,q)=>p.r-q.r||p.j-q.j).forEach(s=>{total++;const r=rec[s.k],t=r?r.t:[];if(r&&r.t[0]===s.ans)first++;
   if(s.r>=0)return a[s.r].push({ans:s.ans,t});
   const used=[...new Set([s.ans,...t])];x.push({q:words(s.q),o:used.map(i=>words(s.o[i]||'')),a:{ans:0,t:t.map(v=>used.indexOf(v))}})});
  return Object.assign({n:pg.n,l:rows.map(t=>t.join(' ')),a},x.length?{x}:{},pg.o?{o:pg.o}:{},pg.h?{h:pg.h}:{},pg.i||b.i?{i:pg.i||b.i}:{})});
 return{id:b.id,t:b.t,done:st.done,first,total,pages}}
function bookFinish(bi){
 const b=BOOKS[bi],st=bookState(b.id);if(!st.done){st.done=new Date().toLocaleDateString('sv');save()}
 const r=bookResult(b);
 view(`<div class="card"><div class="big"><img class="bi big3" src="${iconUrl(b.ic)}" alt=""></div><div class="steps">${r.pages.map(p=>p.a.flat().map(a=>a.t[0]===a.ans?'✅':'🟧').join('')).join(' ')}</div>
 <div class="row"><button class="main icon" id="share" aria-label="שיתוף">📤</button><button class="icon" id="map" aria-label="לחוברת">📒</button></div><p id="shst"></p></div>`);
 on('#map',()=>bookHome(bi));
 on('#share',async()=>{$('#shst').textContent='⏳';try{$('#shst').textContent=await sharePdf(r,'עומר')}catch(e){$('#shst').textContent='❌'}})}
/* ---------- the PDF: pages drawn on a canvas, each saved as a JPEG inside a small PDF ----------
   the same drawing is in OurTrip (lib/workbook.ts), for the parents' share; keep the two alike */
const loadImg=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
const SIGN={1:'>',2:'<',3:'='};
/* one row, left to right; returns its width (dry: measure only) */
function pdfRow(g,toks,ans,o,imgs,x0,cy,s,dry){
 if(o.length||toks.includes('?b'))return pdfGridRow(g,toks,ans,o,imgs,x0,cy,dry);
 let x=x0,ai=0;const IC=76*s,GAP=18*s;
 const txt=(t,col,size=58)=>{g.font=`bold ${size*s}px Arial`;const w=g.measureText(t).width;if(!dry){g.fillStyle=col;g.fillText(t,x,cy)}x+=w+GAP;return w};
 const pic=(id,size=IC,step)=>{if(imgs[id]){if(!dry)g.drawImage(imgs[id],x,cy-size/2,size,size);x+=(step||size)}else txt(id,'#111',30)};
 const cross=(x1,w)=>{if(dry)return;g.strokeStyle='#dc2626';g.lineWidth=5*s;g.beginPath();g.moveTo(x1-4,cy+16*s);g.lineTo(x1+w+4,cy-16*s);g.stroke()};
 for(const t of toks){
  const grp=/^(\d+)\*([a-zA-Z]+)$/.exec(t);
  if(grp){for(let i=0;i<+grp[1];i++)pic(grp[2],IC*.62,IC*.5);x+=GAP;continue}
  if(t[0]!=='?'){if(/^[a-zA-Z]+$/.test(t)){pic(t);x+=GAP}else txt(t==='-'?'−':t,'#111');continue}
  const a=ans[ai++]||{ans:0,t:[]},show=v=>t==='?s'?SIGN[v]||'?':String(v);
  for(const v of a.t){if(v===a.ans)continue;const x1=x;
   if(t==='?i'&&o[v]){pic(o[v]);cross(x1,x-x1);x+=GAP}else cross(x1,txt(show(v),'#dc2626'))}
  if(!a.t.length){txt('?','#94a3b8');continue}
  if(t==='?i'&&o[a.ans]){const x1=x;pic(o[a.ans]);if(!dry){g.strokeStyle='#16a34a';g.lineWidth=5*s;g.strokeRect(x1-4,cy-IC/2-4,IC+8,IC+8)}x+=GAP}
  else txt(show(a.ans),'#16a34a');
  if(a.t[0]===a.ans)txt('✓','#16a34a',50)}
 return x-x0}
/* a row of a symbol grid (sudoku): fixed cells; the answer in a frame (green on the first try, orange
   after mistakes) with the wrong symbols small and crossed out beside it */
function pdfGridRow(g,toks,ans,o,imgs,x0,cy,dry){
 const CW=150,IC=76,SM=34,cells=toks.filter(t=>t!=='?b').length;if(dry)return cells*CW;let ai=0,c=-1;
 toks.forEach(t=>{
  if(t==='?b'){/* the maze: a Hanukkah thing framed (green on the first try), a wrong pick crossed out */
   const a=ans[ai++]||{ans:0,t:[]},x=x0+c*CW;if(!a.t.length)return;
   if(a.ans===1){g.strokeStyle=a.t[0]===1?'#16a34a':'#f59e0b';g.lineWidth=5;g.strokeRect(x+8,cy-IC/2-4,IC+8,IC+8)}
   if(a.ans===0&&a.t.includes(1)){g.strokeStyle='#dc2626';g.lineWidth=5;g.beginPath();g.moveTo(x+8,cy+IC/2);g.lineTo(x+IC+16,cy-IC/2);g.stroke()}
   return}
  c++;const x=x0+c*CW;g.strokeStyle='#94a3b8';g.lineWidth=2;g.strokeRect(x,cy-48,CW,96);
  const pic=(id,px,py,sz)=>{if(imgs[id])g.drawImage(imgs[id],px,py-sz/2,sz,sz)};
  if(t!=='?i'){pic(t,x+12,cy,IC);return}
  const a=ans[ai++]||{ans:0,t:[]};
  if(!a.t.length){g.fillStyle='#94a3b8';g.font='bold 58px Arial';g.fillText('?',x+30,cy);return}
  pic(o[a.ans],x+12,cy,IC);g.strokeStyle=a.t[0]===a.ans?'#16a34a':'#f59e0b';g.lineWidth=5;g.strokeRect(x+8,cy-IC/2-4,IC+8,IC+8);
  a.t.filter(v=>v!==a.ans).slice(0,2).forEach((v,k)=>{const py=cy-22+k*44;pic(o[v],x+CW-SM-8,py,SM);
   g.strokeStyle='#dc2626';g.lineWidth=4;g.beginPath();g.moveTo(x+CW-SM-12,py+SM/2);g.lineTo(x+CW-4,py-SM/2);g.stroke()})});
 return cells*CW}
/* a question in words (right to left): the question, the wrong answers crossed out, the right one in green */
function pdfText(g,it,xr,cy){
 g.direction='rtl';g.textAlign='right';g.font='32px Arial';g.fillStyle='#111';g.fillText(it.q,xr,cy);xr-=g.measureText(it.q).width+40;
 const put=(t,col,cross)=>{g.font='bold 32px Arial';g.fillStyle=col;g.fillText(t,xr,cy);const w=g.measureText(t).width;
  if(cross){g.strokeStyle='#dc2626';g.lineWidth=4;g.beginPath();g.moveTo(xr+4,cy-12);g.lineTo(xr-w-4,cy+12);g.stroke()}xr-=w+24};
 const a=it.a;a.t.forEach(v=>{if(v!==a.ans)put(it.o[v]||'?','#dc2626',true)});
 if(!a.t.length)put('?','#94a3b8');else{put(it.o[a.ans]||'','#16a34a');if(a.t[0]===a.ans)put('✓','#16a34a')}
 g.direction='ltr';g.textAlign='left'}
/* the page's title and instruction, wrapped to the box (lines of {t, b: bold}) */
function pdfHead(g,p,width){
 const out=[],wrap=(text,font,b)=>{g.font=font;let ln='';for(const w of text.split(' ')){const t=ln?ln+' '+w:w;if(ln&&g.measureText(t).width>width){out.push({t:ln,b});ln=w}else ln=t}if(ln)out.push({t:ln,b})};
 if(p.h)wrap(p.h,'bold 36px Arial',true);if(p.i)wrap(p.i,'32px Arial',false);
 return out}
async function bookCanvases(r,name,icons){
 const W=1240,H=1754,M=70,imgs={},ROW=96,LEFT=M+150;
 const ids=new Set(r.pages.flatMap(p=>[...(p.l.join(' ').match(/[a-zA-Z]+/g)||[]),...(p.o||[])]));
 for(const id of ids){if(icons[id])imgs[id]=await loadImg(icons[id])}
 const pages=[];let c,g,y;
 const page=()=>{c=document.createElement('canvas');c.width=W;c.height=H;g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,H);g.textBaseline='middle';pages.push(c);y=M};
 page();
 g.direction='rtl';g.textAlign='right';g.fillStyle='#134e4a';
 g.font='bold 60px Arial';g.fillText(r.t+' - '+name,W-M,y+30);
 g.font='34px Arial';g.fillStyle='#334155';
 const dt=(r.done||new Date().toLocaleDateString('sv')).split('-').reverse().join('/');
 g.fillText(`${dt} · ${r.first} מתוך ${r.total} נכונות בניסיון הראשון`,W-M,y+100);
 g.font='28px Arial';g.fillText('ירוק: התשובה הנכונה · אדום מחוק: תשובה שגויה שניתנה קודם',W-M,y+150);
 y+=200;
 for(const p of r.pages){
  const head=pdfHead(g,p,W-2*M-60),xs=p.x||[],XR=58,fix=head.length*44+(head.length?20:0)+xs.length*XR+50,
   row=Math.min(ROW,p.l.length?(H-2*M-fix)/p.l.length:ROW),h=fix+p.l.length*row;
  if(y+h>H-M)page();
  g.direction='ltr';g.textAlign='left';
  g.strokeStyle='#fdba74';g.lineWidth=10;g.strokeRect(M,y,W-2*M,h);
  g.fillStyle='#64748b';g.font='28px Arial';g.fillText(String(p.n),M+20,y+h-28);
  g.direction='rtl';g.textAlign='right';
  head.forEach((ln,k)=>{g.font=ln.b?'bold 36px Arial':'32px Arial';g.fillStyle=ln.b?'#134e4a':'#334155';g.fillText(ln.t,W-M-30,y+40+k*44)});
  g.direction='ltr';g.textAlign='left';
  const top=y+(head.length?head.length*44+20:0);
  p.l.forEach((l,i)=>{const toks=l.split(' '),cy=top+30+i*row+row/2,o=p.o||[];
   const w=pdfRow(g,toks,p.a[i],o,imgs,LEFT,cy,1,true),s=Math.min(row/ROW,(W-M-30-LEFT)/w);
   pdfRow(g,toks,p.a[i],o,imgs,LEFT,cy,s,false)});
  xs.forEach((it,k)=>pdfText(g,it,W-M-30,top+30+p.l.length*row+k*XR+XR/2));
  y+=h+36}
 return pages}
function pdfBytes(jpegs){
 const enc=new TextEncoder(),parts=[],offs=[];let len=0;
 const add=b=>{const u=typeof b==='string'?enc.encode(b):b;parts.push(u);len+=u.length};
 const obj=(n,body)=>{offs[n]=len;add(`${n} 0 obj\n`);body.forEach(add);add('\nendobj\n')};
 const PW=595,PH=842,N=jpegs.length,kids=jpegs.map((_,i)=>`${3+i*3} 0 R`).join(' ');
 add('%PDF-1.4\n');
 obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);
 obj(2,[`<< /Type /Pages /Kids [${kids}] /Count ${N} >>`]);
 jpegs.forEach((j,i)=>{const p=3+i*3,cs=`q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  obj(p,[`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${p+2} 0 R >> >> /Contents ${p+1} 0 R >>`]);
  obj(p+1,[`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`]);
  obj(p+2,[`<< /Type /XObject /Subtype /Image /Width ${j.w} /Height ${j.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.data.length} >>\nstream\n`,j.data,'\nendstream'])});
 const xref=len,n=3+N*3;
 add(`xref\n0 ${n}\n0000000000 65535 f \n`+offs.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join(''));
 add(`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
 return new Blob(parts,{type:'application/pdf'})}
async function bookPdf(r,name,icons){
 const cs=await bookCanvases(r,name,icons),jp=[];
 for(const c of cs){const b=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.88));jp.push({w:c.width,h:c.height,data:new Uint8Array(await b.arrayBuffer())})}
 return pdfBytes(jp)}
/* share sheet where the device has one (WhatsApp, mail), else a download */
async function sharePdf(r,name){
 const icons={};Object.keys(ICONS).forEach(k=>icons[k]=iconUrl(k));
 const blob=await bookPdf(r,name,icons),fn=`${r.t} - ${name}.pdf`,file=new File([blob],fn,{type:'application/pdf'});
 if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:fn});return '✅'}catch(e){if(e.name==='AbortError')return ''}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);return '⬇️'}
/* for the snapshot: results plus the drawings of the symbols they use, so OurTrip can draw the PDF too */
/* for the snapshot: each started workbook with the drawings of the symbols it uses, so OurTrip can draw the PDF too */
function bookSnapshots(){
 return BOOKS.filter(x=>S.book&&S.book[x.id]&&Object.keys(S.book[x.id].p).length).map(b=>{
  const r=bookResult(b),icons={};
  r.pages.forEach(p=>[...(p.l.join(' ').match(/[a-zA-Z]+/g)||[]),...(p.o||[])].forEach(k=>{if(ICONS[k])icons[k]=ICONS[k]}));
  return Object.assign(r,{icons})})}
