// 提取脚本：原神
const extractGenshin = `(() => {
  const bgPicture = document.querySelector('.clg-image.clg-layout-home-bg');
  if (!bgPicture) return null;
  const imgElement = bgPicture.querySelector('img');
  if (!imgElement || !imgElement.src) return null;
  return imgElement.src.split('?x-oss-process')[0];
})()`;

// 提取脚本：星穹铁道
const extractStarRail = `(() => {
  try {
    const bgPicture = document.querySelector('.clg-image.clg-layout-home-bg');
    if (!bgPicture) {
      console.error('Main visual background element not found');
      return null;
    }
    const imgElement = bgPicture.querySelector('img');
    if (!imgElement || !imgElement.src) {
      console.error('Image src not found');
      return null;
    }
    let imageUrl = imgElement.src;
    if (imageUrl.includes('?x-oss-process')) {
      imageUrl = imageUrl.split('?x-oss-process')[0];
    }
    console.log('✅ 成功提取星穹铁道主视觉图:', imageUrl);
    return imageUrl;
  } catch (e) {
    console.error('执行出错:', e);
    return null;
  }
})()`;

// 提取脚本：绝区零
const extractZenless = `(() => {
  try {
    const mainKvContainer = document.querySelector('.app-kv__main');
    if (mainKvContainer) {
      const bgStyle = mainKvContainer.style.backgroundImage;
      const imageUrl = bgStyle.match(/url\(["'&]*(https:\/\/fastcdn\.mihoyo\.com[^"'&]+)"'&]*\)/)?.[1];
      if (imageUrl) {
        const rawImageUrl = imageUrl.includes('?x-oss-process')
          ? imageUrl.split('?x-oss-process')[0]
          : imageUrl;
        return rawImageUrl;
      }
    }
    const elements = document.querySelectorAll('*[style*="background-image"]');
    for (const el of elements) {
      const bgStyle = el.style.backgroundImage;
      if (bgStyle.includes('fastcdn.mihoyo.com')) {
        const imageUrl = bgStyle.match(/url\(["'&]*(https:\/\/fastcdn\.mihoyo\.com[^"'&]+)"'&]*\)/)?.[1];
        if (imageUrl) {
          const rawImageUrl = imageUrl.includes('?x-oss-process')
            ? imageUrl.split('?x-oss-process')[0]
            : imageUrl;
          return rawImageUrl;
        }
      }
    }
    const imgElements = document.querySelectorAll('img');
    for (const img of imgElements) {
      if (img.src.includes('fastcdn.mihoyo.com')) {
        const rawImageUrl = img.src.includes('?x-oss-process')
          ? img.src.split('?x-oss-process')[0]
          : img.src;
        return rawImageUrl;
      }
    }
    return null;
  } catch (error) {
    return null;
  }
})()`;

// 提取脚本：鸣潮
const extractWuthering = `(() => {
  try {
    const videoContainer = document.querySelector('.video-container');
    if (videoContainer) {
      const videoElement = videoContainer.querySelector('video');
      if (videoElement && videoElement.poster) {
        return videoElement.poster;
      }
      const imgElement = videoContainer.querySelector('img');
      if (imgElement && imgElement.src) {
        return imgElement.src;
      }
    }
    const images = document.querySelectorAll('img[src*="bg-poster.webp"]');
    if (images.length > 0) {
      return images[0].src;
    }
    return null;
  } catch (error) {
    return null;
  }
})()`;

// 提取脚本：明日方舟终末地
const extractEndfield = `(() => {
  try {
    console.log('Starting to extract Arknights: Endfield main visual image from theme gallery');
    const resourceData = window.__resource || [];
    console.log('window.__resource length:', resourceData.length);
    if (Array.isArray(resourceData)) {
      const imageUrls = resourceData
        .filter(item => item && item.href)
        .map(item => item.href)
        .filter(url => {
          const hasFilterKey = url.includes('assets/imgs/');
          const noExcludeKey = ![ 'logo', 'deco', 'cr-', 'text', 'zh-', 'en-', 'ja-', 'ko-' ].some(exclude => url.includes(exclude));
          const isImage = /\.(jpg|png|webp)$/i.test(url);
          return hasFilterKey && noExcludeKey && isImage;
        });
      const uniqueUrls = [ ...new Set(imageUrls) ];
      console.log('Found matching image count:', uniqueUrls.length);
      if (uniqueUrls.length > 0) {
        console.log('Using found image:', uniqueUrls[0]);
        return uniqueUrls[0];
      }
    }
    console.log('window.__resource not found, trying to extract from DOM');
    const elements = document.querySelectorAll('*');
    const backgroundImages = [];
    for (const el of elements) {
      try {
        const bgImage = window.getComputedStyle(el).backgroundImage;
        if (bgImage && bgImage !== 'none') {
          const match = bgImage.match(/url\(['"]?([^'"]+)['"]?\)/);
          if (match && match[1]) {
            backgroundImages.push(match[1]);
          }
        }
      } catch (e) {
      }
    }
    console.log('Found background image count:', backgroundImages.length);
    if (backgroundImages.length > 0) {
      const possibleKvImages = backgroundImages.filter(url => 
        (url.includes('assets/imgs/') || url.includes('media/')) && 
        (url.includes('.jpg') || url.includes('.png') || url.includes('.webp')) &&
        !url.includes('icon') &&
        !url.includes('logo')
      );
      console.log('Possible main visual image count:', possibleKvImages.length);
      if (possibleKvImages.length > 0) {
        console.log('Using possible main visual image:', possibleKvImages[0]);
        return possibleKvImages[0];
      }
    }
    console.log('Trying to find img tags');
    const imgs = document.querySelectorAll('img');
    console.log('Found img tag count:', imgs.length);
    const validImgs = [];
    for (const img of imgs) {
      if (img.src && img.src.startsWith('http')) {
        validImgs.push(img.src);
      }
    }
    if (validImgs.length > 0) {
      console.log('Using first valid img:', validImgs[0]);
      return validImgs[0];
    }
    console.log('All attempts failed, returning null');
    return null;
  } catch (error) {
    console.error('Internal error when fetching Endfield main visual image:', error);
    return null;
  }
})()`;

// 游戏爬虫策略表
export const SCRAPER_CONFIGS = {
  genshin: {
    gameName: '原神',
    targetUrl: 'https://ys.mihoyo.com/cloud/#/',
    fallbackUrl: 'https://act-webstatic.mihoyo.com/puzzle/hk4e/pz_RkE0BhEY8o/resource/puzzle/2026/02/13/87e0897de591b76360f562ee5dc32116_1237483236121694286.jpeg',
    timeoutMs: 20000,
    renderDelayMs: 3000,
    extractScript: extractGenshin
  },
  starrail: {
    gameName: '星穹铁道',
    targetUrl: 'https://sr.mihoyo.com/cloud/#/',
    fallbackUrl: 'https://act-webstatic.mihoyo.com/puzzle/hk4e/pz_RkE0BhEY8o/resource/puzzle/2026/02/13/87e0897de591b76360f562ee5dc32116_1237483236121694286.jpeg',
    timeoutMs: 10000,
    renderDelayMs: 3000,
    extractScript: extractStarRail
  },
  zenless: {
    gameName: '绝区零',
    targetUrl: 'https://zzz.mihoyo.com/cloud-feat/#/',
    fallbackUrl: 'https://fastcdn.mihoyo.com/mi18n/clgm_cn/m20241122hy3aqgc2dc/upload/212bc25add9a806c0e71b080c63343e1_7690853212964237538.png',
    timeoutMs: 20000,
    renderDelayMs: 8000,
    extractScript: extractZenless
  },
  wuthering: {
    gameName: '鸣潮',
    targetUrl: 'https://mc.kurogames.com/',
    fallbackUrl: 'https://mc.kurogames.com/website-preface/video/bg/bg-poster.webp',
    timeoutMs: 20000,
    renderDelayMs: 5000,
    extractScript: extractWuthering
  },
  endfield: {
    gameName: '明日方舟：终末地',
    targetUrl: 'https://endfield.hypergryph.com/special/over-the-frontier',
    fallbackUrl: 'https://act-webstatic.mihoyo.com/puzzle/hk4e/pz_RkE0BhEY8o/resource/puzzle/2026/02/13/87e0897de591b76360f562ee5dc32116_1237483236121694286.jpeg',
    timeoutMs: 20000,
    renderDelayMs: 5000,
    extractScript: extractEndfield
  }
};