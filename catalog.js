/**
 * Audrey Winter Observatory Hub — Curated Works & Artwork Catalog
 * Pure relative paths + GitHub Releases URLs for large media in online mode.
 */
(function (global) {
  'use strict';

  const GITHUB_REPO = 'kleinmoretti1782-byte/audrey-observatory-hub';
  const RELEASE_TAG = 'v1.0.0';
  const RELEASE_BASE = `https://github.com/${GITHUB_REPO}/releases/download/${RELEASE_TAG}`;
  const REPO_URL = `https://github.com/${GITHUB_REPO}`;
  const RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO}/releases/tag/${RELEASE_TAG}`;

  const WORKS = [
    /* ===================== 桌面伴侣 ===================== */
    {
      id: 'pet_v5',
      category: 'pet',
      categoryLabel: '桌面伴侣',
      title: '奥黛丽桌宠 v5.1 · 星轨活体伴侣',
      en: 'Audrey Desktop Pet v5.1',
      badge: 'Win11 桌面端',
      description: '四套星轨衣橱换装、10 级羁绊成长、轻盈待办小秘书、AI 对话与物理小玩具，常驻屏幕角落陪伴你学习与写代码。',
      tags: ['Python', 'PyQt / Win32', '四套衣橱', '互动伴侣'],
      coverType: 'image',
      coverSrc: 'gallery/thumbs/audrey_pet_sheet_v2_1798524211975.jpg',
      launchId: 'pet_v5',
      folderId: 'pet_v5',
      localDownloadUrl: '/api/media/pet_v5_share_zip',
      releaseDownloadUrl: `${RELEASE_BASE}/audrey_pet_v5_share.zip`,
      releaseSize: '2.8 MB'
    },

    /* ===================== 互动网页 ===================== */
    {
      id: 'countdown_2027',
      category: 'web',
      categoryLabel: '互动网页',
      title: '2027 跨年互动烟花',
      en: '2027 New Year Fireworks',
      badge: '声画互动',
      description: '冬夜天文台露台上的跨年烟花盛典：实时倒计时、点击放飞专属烟花、Web Audio 烟花礼炮音效与新年心愿纸鹤。',
      tags: ['Canvas', 'Web Audio', '2027 跨年', '离线可玩'],
      coverType: 'image',
      coverSrc: 'gallery/thumbs/audrey_2027_balcony_1798564184704.jpg',
      href: 'works/audrey_2027_countdown/index.html',
      folderId: 'countdown_2027'
    },
    {
      id: 'ambient_mixer',
      category: 'web',
      categoryLabel: '互动网页',
      title: '星轨专注白噪音混音台',
      en: 'Star-Orbit Ambient Mixer',
      badge: '8 轨纯合成',
      description: '零外部音频依赖的 8 轨 Web Audio 实时合成白噪音台：冬夜细雨、壁炉、星风、夜行列车、风铃涟漪、睡眠渐弱与专注番茄钟。',
      tags: ['Web Audio', '8 轨混音', '番茄钟', '双主题'],
      coverType: 'vector',
      coverTheme: 'mixer',
      href: 'works/audrey_ambient_mixer/index.html',
      folderId: 'ambient_mixer'
    },
    {
      id: 'nebula_studio',
      category: 'web',
      categoryLabel: '互动网页',
      title: 'NEBULA · 粒子星河创作台',
      en: 'WebGL2 GPGPU Particle Studio',
      badge: '特别联动展品',
      description: '零依赖 WebGL2 百万级 GPGPU 粒子星河实验室：11 种 3D 数学星体形态、黑洞/水母/文字塑形、HDR 泛光与生成式音乐。',
      tags: ['WebGL2', 'GPGPU', '特别联动', '生成音乐'],
      coverType: 'vector',
      coverTheme: 'nebula',
      href: 'works/nebula/index.html',
      folderId: 'nebula'
    },
    {
      id: 'starlight_theme',
      category: 'web',
      categoryLabel: '互动网页',
      title: 'Audrey Starlight v2.0 主题展厅',
      en: 'Starlight UI Theme Showcase',
      badge: '4 组 8 套配色',
      description: '为开发界面打造的星轨主题插件展示页，实时计算 WCAG 2.1 对比度，完整呈现深浅双模式与 60fps 星轨壁纸设计。',
      tags: ['UI 主题', 'WCAG 校验', '深浅双模'],
      coverType: 'image',
      coverSrc: 'gallery/thumbs/audrey_home_dark_1798372397347.jpg',
      href: 'works/starlight_theme/audrey_theme_v2_showcase.html',
      folderId: 'starlight_theme'
    },
    {
      id: 'demo_orbital_synth',
      category: 'web',
      categoryLabel: '互动网页',
      title: '星轨筑音师 · Orbital Synth',
      en: 'Interactive Orbital Synthesizer',
      badge: '音乐实验',
      description: '在旋转星轨上点亮音符节点，用几何轨道编织治愈系星际琶音与空灵旋律的互动音乐玩具。',
      tags: ['Web Audio', '音序器', '星轨几何'],
      coverType: 'vector',
      coverTheme: 'synth',
      href: 'works/demos/orbital_synth.html',
      folderId: 'web_demos'
    },
    {
      id: 'demo_audrey_lab',
      category: 'web',
      categoryLabel: '互动网页',
      title: '奥黛丽物理实验室',
      en: 'Audrey Physics Lab',
      badge: '引力沙盒',
      description: '轻盈好玩的星尘物理交互小实验，拖拽、弹射与碰撞中观察星光粒子的优雅轨迹。',
      tags: ['物理沙盒', 'Canvas', '互动实验'],
      coverType: 'vector',
      coverTheme: 'lab',
      href: 'works/demos/audrey_lab.html',
      folderId: 'web_demos'
    },
    {
      id: 'demo_christmas_gift',
      category: 'web',
      categoryLabel: '互动网页',
      title: '冬夜圣诞互动礼物盒',
      en: 'Winter Christmas Gift Box',
      badge: '节日彩蛋',
      description: '装满飘雪、暖光与星愿祝福的冬夜圣诞拆礼互动页，轻点缎带揭开奥黛丽的节日惊喜。',
      tags: ['节日贺卡', '飘雪动效', '互动彩蛋'],
      coverType: 'vector',
      coverTheme: 'gift',
      href: 'works/demos/christmas_gift.html',
      folderId: 'web_demos'
    },
    {
      id: 'demo_antigravity_launch',
      category: 'web',
      categoryLabel: '互动网页',
      title: 'Antigravity 启动仪式动画',
      en: 'Antigravity Launch Sequence',
      badge: '视觉演艺',
      description: '星轨点火、能量汇聚与反重力升空的全屏仪式感视觉动画网页演示。',
      tags: ['动效演艺', '星际视觉', 'SVG / Canvas'],
      coverType: 'vector',
      coverTheme: 'launch',
      href: 'works/demos/antigravity_launch.html',
      folderId: 'web_demos'
    },
    {
      id: 'demo_pet_widget',
      category: 'web',
      categoryLabel: '互动网页',
      title: '奥黛丽桌宠 · 网页互动版',
      en: 'Audrey Web Pet Widget',
      badge: '浏览器轻体验',
      description: '无需安装 Python，直接在浏览器里抚摸、对话与逗玩奥黛丽的轻量级网页伴侣雏形。',
      tags: ['网页桌宠', '即开即玩', '互动对话'],
      coverType: 'image',
      coverSrc: 'gallery/thumbs/audrey_outfit_observatory_1798560833587.jpg',
      href: 'works/demos/audrey_pet_widget.html',
      folderId: 'web_demos'
    },

    /* ===================== 跨年视频 ===================== */
    {
      id: 'video_observatory',
      category: 'video',
      categoryLabel: '跨年视频',
      title: '冬夜天文台 · 星轨印象短片',
      en: 'Winter Observatory Ambient Film',
      badge: '16:9 · 4.8 MB',
      description: '内置于展厅的冬夜天文台微光印象短片，星雪轻落与暖灯相映，本地与 GitHub Pages 皆可直接流畅播放。',
      tags: ['MP4', '16:9 横屏', '展厅内置'],
      coverType: 'image',
      coverSrc: 'gallery/thumbs/audrey_home_dark_1798372397347.jpg',
      aspect: 'landscape',
      mediaId: 'winter_observatory',
      staticVideoUrl: 'media/audrey_winter_observatory.mp4',
      downloadUrl: 'media/audrey_winter_observatory.mp4',
      sourceKind: 'bundled',
      folderId: 'observatory_video'
    },
    {
      id: 'video_fireworks_v2',
      category: 'video',
      categoryLabel: '跨年视频',
      title: '2027 跨年烟花盛典 · 升级版 v2',
      en: '2027 Fireworks Celebration v2',
      badge: '16:9 · 14.1 MB',
      description: '重制升级配乐与璀璨烟花演艺的 2027 跨年纪念影片 v2，附带倒数语音与满屏金色星雨。',
      tags: ['MP4', '16:9 升级版', 'Release 托管'],
      coverType: 'image',
      coverSrc: 'gallery/thumbs/audrey_2027_balcony_1798564184704.jpg',
      aspect: 'landscape',
      mediaId: 'fireworks_v2',
      staticVideoUrl: `${RELEASE_BASE}/audrey_2027_newyear_fireworks_v2.mp4`,
      downloadUrl: `${RELEASE_BASE}/audrey_2027_newyear_fireworks_v2.mp4`,
      sourceKind: 'release',
      folderId: 'fireworks_video'
    },
    {
      id: 'video_fireworks_v1',
      category: 'video',
      categoryLabel: '跨年视频',
      title: '2027 跨年烟花盛典 · 经典版 v1',
      en: '2027 Fireworks Classic v1',
      badge: '16:9 · 14.3 MB',
      description: '首版 2027 跨年露台烟花纪念短片，珍藏初代配乐节奏与温润夜景光影。',
      tags: ['MP4', '16:9 经典版', 'Release 托管'],
      coverType: 'image',
      coverSrc: 'gallery/thumbs/audrey_outfit_hanfu_1798561465824.jpg',
      aspect: 'landscape',
      mediaId: 'fireworks_v1',
      staticVideoUrl: `${RELEASE_BASE}/audrey_2027_newyear_fireworks.mp4`,
      downloadUrl: `${RELEASE_BASE}/audrey_2027_newyear_fireworks.mp4`,
      sourceKind: 'release',
      folderId: 'fireworks_video'
    },
    {
      id: 'video_fireworks_vertical',
      category: 'video',
      categoryLabel: '跨年视频',
      title: '2027 跨年烟花盛典 · 竖屏珍藏版',
      en: '2027 Fireworks Vertical Edition',
      badge: '9:16 · 12.0 MB',
      description: '专为手机满屏观赏与分享剪裁的 9:16 竖屏跨年烟花短片，抬头即见漫天星火。',
      tags: ['MP4', '9:16 竖屏', '手机适配'],
      coverType: 'image',
      coverSrc: 'gallery/thumbs/audrey_catgirl_1798371963989.jpg',
      aspect: 'portrait',
      mediaId: 'fireworks_vertical',
      staticVideoUrl: `${RELEASE_BASE}/audrey_2027_newyear_fireworks_vertical.mp4`,
      downloadUrl: `${RELEASE_BASE}/audrey_2027_newyear_fireworks_vertical.mp4`,
      sourceKind: 'release',
      folderId: 'fireworks_video'
    }
  ];

  const ARTWORKS = [
    {
      id: 'art_catgirl',
      title: '奥黛丽 · 星轨初遇立绘',
      subtitle: '角色基准立绘 · 864×1152',
      caption: '银蓝星发、星轨发饰与柔和微笑，构成整个冬夜天文台宇宙的灵感原点。',
      thumb: 'gallery/thumbs/audrey_catgirl_1798371963989.jpg',
      full: 'gallery/artwork/audrey_catgirl_1798371963989.jpg',
      tags: ['角色立绘', '星轨初遇']
    },
    {
      id: 'art_2027_balcony',
      title: '2027 跨年露台 · 星火之约',
      subtitle: '跨年主视觉 · 1344×756',
      caption: '在冬夜天文台露台眺望漫天跨年烟火，一起倒数迎接全新的 2027 年。',
      thumb: 'gallery/thumbs/audrey_2027_balcony_1798564184704.jpg',
      full: 'gallery/artwork/audrey_2027_balcony_1798564184704.jpg',
      tags: ['2027 跨年', '主视觉']
    },
    {
      id: 'art_home_dark',
      title: '冬夜天文台 · 午夜星空',
      subtitle: '暗色主题主视觉 · 1344×756',
      caption: '静谧深邃的穹顶星夜与琥珀台灯微光，亦是 Starlight 深色主题与短片的母图。',
      thumb: 'gallery/thumbs/audrey_home_dark_1798372397347.jpg',
      full: 'gallery/artwork/audrey_home_dark_1798372397347.jpg',
      tags: ['午夜星空', '主题壁纸']
    },
    {
      id: 'art_home_light_1',
      title: '晨光天文台 · 曦光初现',
      subtitle: '浅色主题主视觉 A · 1344×756',
      caption: '清晨柔光透过天文台玻璃窗洒落在书桌与星图上，清澈温暖。',
      thumb: 'gallery/thumbs/audrey_home_light_1798372400454.jpg',
      full: 'gallery/artwork/audrey_home_light_1798372400454.jpg',
      tags: ['晨光白昼', '主题壁纸']
    },
    {
      id: 'art_home_light_2',
      title: '白昼星轨 · 晴空茶歇',
      subtitle: '浅色主题主视觉 B · 1344×756',
      caption: 'Starlight 浅色旗舰壁纸版本，明朗通透的蓝白金调色方案。',
      thumb: 'gallery/thumbs/audrey_home_light_1798372436409.jpg',
      full: 'gallery/artwork/audrey_home_light_1798372436409.jpg',
      tags: ['晨光白昼', '旗舰壁纸']
    },
    {
      id: 'art_outfit_observatory',
      title: '衣橱设定 · 天文台礼服',
      subtitle: '桌宠换装原画 · 1344×756',
      caption: '藏蓝金边星纹斗篷裙，满满天文台守夜仪式感的经典正装。',
      thumb: 'gallery/thumbs/audrey_outfit_observatory_1798560833587.jpg',
      full: 'gallery/artwork/audrey_outfit_observatory_1798560833587.jpg',
      tags: ['衣橱设定', '礼服']
    },
    {
      id: 'art_outfit_hanfu',
      title: '衣橱设定 · 星纱新中式',
      subtitle: '桌宠换装原画 · 1344×756',
      caption: '珠光盘扣短袄配流苏星纱长裙，将东方雅韵织入星河之中。',
      thumb: 'gallery/thumbs/audrey_outfit_hanfu_1798561465824.jpg',
      full: 'gallery/artwork/audrey_outfit_hanfu_1798561465824.jpg',
      tags: ['衣橱设定', '新中式']
    },
    {
      id: 'art_outfit_pajama',
      title: '衣橱设定 · 冬日软萌睡衣',
      subtitle: '桌宠换装原画 · 1344×756',
      caption: '毛绒针织开衫与猫爪口袋，深夜陪伴写代码最松弛治愈的居家装扮。',
      thumb: 'gallery/thumbs/audrey_outfit_pajama_1798561405536.jpg',
      full: 'gallery/artwork/audrey_outfit_pajama_1798561405536.jpg',
      tags: ['衣橱设定', '睡衣']
    },
    {
      id: 'art_pet_sheet_v2',
      title: '桌宠设定表 v2 · 动作与神态',
      subtitle: '精灵图设计稿 · 1344×756',
      caption: '桌宠 v5 精修版动作设定集：待机、漂浮、开心与小憩四态一应俱全。',
      thumb: 'gallery/thumbs/audrey_pet_sheet_v2_1798524211975.jpg',
      full: 'gallery/artwork/audrey_pet_sheet_v2_1798524211975.jpg',
      tags: ['桌宠设定', '精灵图']
    },
    {
      id: 'art_pet_sheet_1',
      title: '桌宠设定表 · 初代四态草图',
      subtitle: '早期设计稿 A · 1344×756',
      caption: '记录奥黛丽桌宠最初诞生的形态探索与可爱比例稿。',
      thumb: 'gallery/thumbs/audrey_pet_sheet_1798523314068.jpg',
      full: 'gallery/artwork/audrey_pet_sheet_1798523314068.jpg',
      tags: ['桌宠设定', '初代稿']
    },
    {
      id: 'art_pet_sheet_2',
      title: '桌宠设定表 · 互动表情集',
      subtitle: '早期设计稿 B · 1344×756',
      caption: '俏皮眨眼、星芒惊喜与打盹神情，赋予桌面伙伴鲜活灵魂。',
      thumb: 'gallery/thumbs/audrey_pet_sheet_1798523367651.jpg',
      full: 'gallery/artwork/audrey_pet_sheet_1798523367651.jpg',
      tags: ['桌宠设定', '表情集']
    }
  ];

  global.AudreyHubCatalog = {
    GITHUB_REPO,
    RELEASE_TAG,
    RELEASE_BASE,
    REPO_URL,
    RELEASES_PAGE_URL,
    WORKS,
    ARTWORKS
  };
})(window);
