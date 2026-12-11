function numberedPages(suffix, widths, descriptions) {
  return descriptions.map((description, index) => [
    `画板 ${index + 1}${suffix}.webp`,
    description,
    widths[index],
  ]);
}

const packagingCasePages = {
  pomzik: numberedPages('@3x', [2526, 2527, 2527, 2526, 2527, 2527, 2526, 2527, 2527], [
    '狗零食包装全系列', '品牌与设计概念', '包装配色', '鸭肉小薄片包装组合',
    '鸭肉小薄片盒型展开图', '磨牙棒包装', '蓝莓草莓混合冻干包装',
    '三款混合冻干包装', '品牌海报',
  ]),
  'stan-cafe': [
    ['画板 6@3x.webp', '咖啡品牌包装与物料组合'],
    ['画板 1@3x.webp', '品牌背景文字', 2526, 1787],
    ['画板 2@3x.webp', '咖啡产地与品牌背景', 2526, 1787],
    ['画板 3@3x.webp', '咖啡豆细节', 2526, 1787],
    ['画板 4@3x.webp', '耶加雪菲咖啡罐', 2526, 1787],
    ['画板 1_1@3x.webp', '标志、色彩与标签', 2526, 1787],
    ['画板 6_1@3x.webp', '水果场景中的两款咖啡罐'],
    ['画板 2_1@3x.webp', '坚果与可可场景中的两款咖啡罐', 2526, 1787],
    ['画板 3_1@3x.webp', '咖啡罐与品牌纸杯', 2526, 1787],
    ['画板 4_1@3x.webp', '彩色推广物料', 2526, 1787],
    ['画板 5@3x.webp', '五款咖啡豆信息卡', 2526, 1787],
    ['画板 7@3x.webp', '咖啡袋及标签细节', 2526, 1787],
    ['画板 8@3x.webp', '咖啡袋场景展示'],
  ],
  folia: numberedPages('', [2526, 2527, 2527, 2526, 2527], [
    '四色茶盒组合', '给日常留一杯茶，系列设计概念', '茶盒俯视组合',
    '碧螺春茶盒细节', '茶盒与独立茶包',
  ]),
};

function bookletPages(height, descriptions) {
  return descriptions.map((description, index) => [
    `${String(index + 1).padStart(2, '0')}.webp`, description, 1800, height,
  ]);
}

const bookletCasePages = {
  'hengyu-precision-brochure': bookletPages(2548, [
    '恒屿精密企业画册封面', '企业概览与生产规模', '目录', '厂区与企业介绍扉页',
    '企业介绍与制造数据', '精密零件与加工服务', '生产设备章节扉页', '制造能力与设备清单',
    '六道工序流程', '自动化机器人产线', '质量管理章节扉页', '四道质检流程',
    '仓储与交付能力', '产品追溯与出库记录', '合作流程', '恒屿精密画册封底',
  ]),
  'pomzik-product-booklet': bookletPages(2555, [
    '犬用零食产品册封面', 'POMZIK 品牌介绍', '产品与包装目录', '混合冻干系列章节插画',
    '三款冻干口味与规格', '鸭肉小薄片产品介绍', '鸭肉小薄片外盒与小袋', '超长磨牙棒产品介绍',
    '抽出内托的结构细节', '三款包装正面插画', '三款包装侧面配色', 'POMZIK 产品册封底',
  ]),
};

const youtiaoluCasePages = [
  ['有条路 APP 开场', 1440], ['产品概念与出行场景', 1811], ['首页设计策略与迭代', 1792],
  ['地点选择与同名识别', 1368], ['同一程两种走法', 1677], ['地图编号与三类路线结果', 1480],
  ['调整行程', 1698], ['保存与路线库', 1760], ['同一次骑行的完整流程', 2192],
  ['品牌与小鹿', 1664], ['字体规范', 1496], ['颜色规范', 1491],
  ['图标规范', 1595], ['按钮与交互状态', 1683], ['界面全览与收尾', 1728],
].map(([description, height], index) => [`${String(index + 1).padStart(2, '0')}.webp`, description, 2560, height]);

function showProjectCase(project, categoryKey, categoryTitle) {
  const detail = document.querySelector('#detail');
  const isBrochure = categoryKey === 'brochure';
  const article = document.querySelector('#project-case').content.cloneNode(true);
  article.querySelector('#case-title').textContent = project.title;
  article.querySelector('.packaging-case-series').textContent = project.note;

  if (categoryKey !== 'packaging') {
    article.querySelector('.packaging-case').classList.add(`${categoryKey}-case`);
    for (const back of article.querySelectorAll('.packaging-case-back')) {
      back.href = `./works.html?category=${categoryKey}#detail`;
      back.querySelector('.case-back-label').textContent = isBrochure ? '返回手册作品' : '返回 APP 作品';
    }
  }

  const gallery = article.querySelector('.packaging-case-pages');
  const imageDirectory = `./media/cases/${project.image}/${categoryKey === 'packaging' ? '3x' : 'pages'}/`;
  const pages = project.casePages ?? (isBrochure ? bookletCasePages[project.image] : packagingCasePages[project.image]);
  pages.forEach(([file, description, width = 2526, height = 1786], index) => {
    const image = document.createElement('img');
    image.src = `${imageDirectory}${encodeURIComponent(file)}`;
    image.alt = description;
    image.width = width;
    image.height = height;
    image.loading = index === 0 ? 'eager' : 'lazy';

    if (project.image === 'pomzik' && index === 3) {
      const animation = document.querySelector('#pomzik-page-four-video').content.cloneNode(true);
      animation.querySelector('video').muted = true;
      gallery.append(animation);
    }

    gallery.append(image);
  });

  document.title = `${project.title} · ${categoryTitle}`;
  document.querySelector('.topbar').hidden = true;
  detail.replaceWith(article);
}
