const categories = {
  packaging: {
    title: '包装设计', english: 'Packaging Design', accent: '#9cbaff',
    cover: 'packaging-cover', projectsTitle: '包装作品',
    summary: '三组包装设计预览，涵盖狗零食、咖啡与茶叶。',
    items: [
      {image: 'pomzik', width: 1400, height: 990, title: 'pomzik', note: '狗零食包装系列', alt: '狗零食包装盒、手提袋和小卡的组合渲染', href: './works.html?category=packaging&project=pomzik'},
      {image: 'stan-cafe', preview: 'stan-cafe-fruit-preview', width: 1400, height: 990, title: 'STAN CAFE', note: '咖啡罐包装系列', alt: '水果场景中的花魁和瑰夏两款咖啡罐', href: './works.html?category=packaging&project=stan-cafe'},
      {image: 'folia', width: 1500, height: 1060, title: 'FOLIA', note: '茶叶包装系列', alt: '不同颜色的茶盒组合', href: './works.html?category=packaging&project=folia'},
    ],
  },
  brochure: {
    title: '手册设计', english: 'Booklet Design', accent: '#ffba77',
    cover: 'brochure-cover', projectsTitle: '手册作品',
    items: [
      {
        image: 'hengyu-precision-brochure', preview: 'cases/hengyu-precision-brochure/preview', width: 1440, height: 950,
        title: '恒屿精密企业画册', note: '企业画册 · 16 页',
        alt: '恒屿精密的厂区封面与制造能力内页',
        href: './works.html?category=brochure&project=hengyu-precision-brochure',
      },
      {
        image: 'pomzik-product-booklet', preview: 'cases/pomzik-product-booklet/preview', width: 1440, height: 950,
        title: 'POMZIK 犬用零食产品册', note: '产品宣传册 · 12 页',
        alt: 'POMZIK 犬用零食产品册的黄色封面与三款口味内页',
        href: './works.html?category=brochure&project=pomzik-product-booklet',
      },
    ],
  },
  interface: {
    title: 'APP 设计', english: 'App Design', accent: '#88dcc5',
    cover: 'app-cover', projectsTitle: 'APP 作品',
    items: [
      {
        image: 'youtiaolu', preview: 'cases/youtiaolu/preview', width: 1440, height: 950,
        title: '有条路', note: '路线规划 APP · 界面与品牌设计',
        alt: '有条路 APP 的路线地图、手机界面和领巾小鹿',
        href: './works.html?category=interface&project=youtiaolu',
        casePages: youtiaoluCasePages,
      },
      {
        image: 'bookkeeping', width: 1254, height: 936,
        title: '青柠记账', note: '品牌视觉与界面设计',
        alt: '青柠记账的首页、记一笔与保存结果界面',
        href: './qingning-case/showcase-study.html',
      },
    ],
  },
};

const params = new URLSearchParams(window.location.search);
const requestedCategory = params.get('category');
const key = requestedCategory === 'visual' ? 'brochure' : requestedCategory;
const category = Object.hasOwn(categories, key) ? categories[key] : null;
const project = category?.items.find((item) =>
  item.image === params.get('project') && (key !== 'interface' || item.casePages));
const categoryName = document.querySelector('#category-name');
const categoryDescription = document.querySelector('#category-description');
if (project) {
  showProjectCase(project, key, category.title);
} else if (category) {
  const detail = document.querySelector('#detail');
  const categoryEnglish = document.querySelector('#category-en');
  const cover = category.cover && document.getElementById(category.cover);
  document.title = `${category.title} · 视觉设计作品集`;
  categoryEnglish.textContent = category.english;
  categoryName.textContent = category.title;
  categoryDescription.textContent = category.summary ?? '';
  categoryDescription.hidden = !category.summary;
  detail.style.setProperty('--accent', category.accent);
  if (cover) {
    detail.before(cover.content.cloneNode(true));
    detail.classList.add('category-projects', `${key}-projects`);
    detail.querySelector('.back-link').remove();
    document.querySelector('.topbar').hidden = true;
    categoryEnglish.hidden = true;
    categoryDescription.hidden = true;

    const projectsHeading = document.createElement('h2');
    projectsHeading.id = categoryName.id;
    projectsHeading.textContent = category.projectsTitle;
    categoryName.replaceWith(projectsHeading);
  }

  const gallery = document.querySelector('#detail-gallery');
  for (const item of category.items) {
    const figure = document.createElement('figure');
    figure.className = 'project-figure';
    const image = document.createElement('img');
    image.src = `./media/${item.preview ?? item.image}.webp`;
    image.alt = item.alt;

    figure.append(image);

    if (item.width && item.height) {
      image.width = item.width;
      image.height = item.height;
    }

    const caption = document.createElement('figcaption');
    const title = document.createElement(cover ? 'h3' : 'h2');
    title.textContent = item.title;
    const note = document.createElement('p');
    note.textContent = item.note;
    caption.append(title, note);
    figure.append(caption);
    if (item.href) {
      const link = document.createElement('a');
      link.className = 'project-link';
      link.href = item.href;
      const arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↗';
      caption.append(arrow);
      link.append(figure);
      gallery.append(link);
    } else {
      gallery.append(figure);
    }
  }
} else {
  categoryName.textContent = '未找到该分类';
  categoryDescription.textContent = '返回作品区，可以查看现有的作品分类。';
}
