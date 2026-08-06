import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, PDFDocumentProxy } from 'pdfjs-dist';
import { invoke } from '@tauri-apps/api/core';

interface Props {
  filePath: string;
  /** "scroll" = show all pages (default), "single" = show one page at a time */
  mode?: 'scroll' | 'single';
  /** Current page index (1-based), only used in single mode */
  currentPage?: number;
  /** Per-page CSS rotation in degrees: { [pageNumber]: 0 | 90 | 180 | 270 } */
  pageRotations?: Record<number, number>;
  /** Fired when the active (most visible) page changes in scroll mode */
  onActivePageChange?: (page: number) => void;
}

/// 预渲染缓冲区：视口上下各多渲染 N 页，确保滚动时无白屏
const RENDER_BUFFER = 2;

export default function PdfPreview({ filePath, mode = 'scroll', currentPage = 1, pageRotations = {}, onActivePageChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prevWidthRef = useRef(0);
  const [resizeKey, setResizeKey] = useState(0);

  // 监听容器宽度变化，首次回调必定触发（修复 DOM 布局竞态条件）
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      if (w !== prevWidthRef.current) {
        setResizeKey(k => k + 1);
      }
      prevWidthRef.current = w;
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let pdfDoc: PDFDocumentProxy | null = null;
    const renderedPages = new Set<number>();
    const wrapperMap = new Map<number, HTMLElement>();
    let visibilityObserver: IntersectionObserver | null = null;
    let activeObserver: IntersectionObserver | null = null;
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    let onScroll: (() => void) | null = null;

    const load = async () => {
      const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      GlobalWorkerOptions.workerSrc = workerUrl;

      const b64 = await invoke<string>('read_pdf_bytes', { path: filePath });
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

      pdfDoc = await getDocument({ data: bytes }).promise;
      if (cancelled || !containerRef.current) { pdfDoc.destroy(); return; }

      const container = containerRef.current;
      const containerWidth = container.clientWidth - 32;
      if (containerWidth <= 0) {
        container.innerHTML = '<div class="p-8 text-center text-zinc-500 text-sm">正在加载预览...</div>';
        return;
      }
      container.innerHTML = '';

      const totalPages = mode === 'single' ? 1 : pdfDoc.numPages;

      // ---- 用第一页估算占位符高度 ----
      const firstPage = await pdfDoc.getPage(1);
      const firstViewport = firstPage.getViewport({ scale: 1 });
      const placeholderAspect = firstViewport.width / firstViewport.height;
      const scale = Math.min(containerWidth / firstViewport.width, 2);
      const estimatedHeight = containerWidth / placeholderAspect;

      // ---- 渲染单页的函数 ----
      const renderPage = async (pageNum: number) => {
        if (renderedPages.has(pageNum)) return;
        const wrapper = wrapperMap.get(pageNum);
        if (!wrapper || cancelled) return;

        renderedPages.add(pageNum);
        try {
          const page = await pdfDoc!.getPage(pageNum);
          const viewport = page.getViewport({ scale });
          const rot = pageRotations[pageNum] || 0;

          // Canvas wrapper（居中旋转）
          const canvasWrap = document.createElement('div');
          canvasWrap.style.position = 'absolute';
          canvasWrap.style.top = '50%';
          canvasWrap.style.left = '50%';
          canvasWrap.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
          canvasWrap.style.transformOrigin = 'center center';

          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvas, viewport }).promise;
          canvasWrap.appendChild(canvas);

          // 清除占位文字，放入 canvas
          wrapper.innerHTML = '';
          wrapper.appendChild(canvasWrap);
        } catch (e) {
          console.warn(`[PdfPreview] 第 ${pageNum} 页渲染失败:`, e);
          renderedPages.delete(pageNum);
        }
      };

      // ---- 卸载页面（释放 canvas 内存）----
      const unrenderPage = (pageNum: number) => {
        if (!renderedPages.has(pageNum)) return;
        const wrapper = wrapperMap.get(pageNum);
        if (wrapper) {
          wrapper.innerHTML = '';
          wrapper.textContent = `第 ${pageNum} 页`;
          wrapper.style.display = 'flex';
          wrapper.style.alignItems = 'center';
          wrapper.style.justifyContent = 'center';
          wrapper.style.color = '#a1a1aa';
          wrapper.style.fontSize = '14px';
        }
        renderedPages.delete(pageNum);
      };

      // ---- 创建全部占位符 ----
      for (let i = 1; i <= totalPages; i++) {
        const wrapper = document.createElement('div');
        wrapper.className = 'pdf-page-wrapper';
        wrapper.dataset.pageNumber = String(i);
        wrapper.style.width = `${containerWidth}px`;
        wrapper.style.height = `${estimatedHeight}px`;
        wrapper.style.margin = '0 auto 12px';
        wrapper.style.position = 'relative';
        wrapper.style.boxShadow = '0 2px 12px rgba(0,0,0,0.15)';
        wrapper.style.overflow = 'hidden';
        wrapper.style.background = '#fff';
        wrapper.style.display = 'flex';
        wrapper.style.alignItems = 'center';
        wrapper.style.justifyContent = 'center';
        wrapper.style.color = '#a1a1aa';
        wrapper.style.fontSize = '14px';
        wrapper.style.flexShrink = '0';
        wrapper.textContent = `第 ${i} 页`;
        container.appendChild(wrapper);
        wrapperMap.set(i, wrapper);
      }

      // ---- 可见区域渲染调度 ----
      const scheduleRender = () => {
        if (mode === 'single') {
          renderPage(1);
          return;
        }
        const rect = container.getBoundingClientRect();
        const viewTop = container.scrollTop - RENDER_BUFFER * estimatedHeight;
        const viewBottom = container.scrollTop + rect.height + RENDER_BUFFER * estimatedHeight;

        const toUnrender: number[] = [];
        for (const pn of renderedPages) {
          const w = wrapperMap.get(pn);
          if (!w) continue;
          const top = w.offsetTop;
          const bottom = top + w.offsetHeight;
          if (bottom < viewTop || top > viewBottom) {
            toUnrender.push(pn);
          }
        }
        for (const pn of toUnrender) unrenderPage(pn);

        for (let i = 1; i <= totalPages; i++) {
          const w = wrapperMap.get(i);
          if (!w) continue;
          const top = w.offsetTop;
          const bottom = top + w.offsetHeight;
          if (bottom >= viewTop && top <= viewBottom) {
            renderPage(i);
          }
        }
      };

      // ---- IntersectionObserver：检测页面进入/离开视口 ----
      visibilityObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const pn = parseInt((entry.target as HTMLElement).dataset.pageNumber || '0');
            if (pn > 0 && entry.isIntersecting) {
              renderPage(pn);
            }
          }
        },
        { root: container, rootMargin: `${RENDER_BUFFER * estimatedHeight}px 0px` }
      );
      for (const w of wrapperMap.values()) {
        visibilityObserver.observe(w);
      }

      // ---- 初始渲染前几页 ----
      if (mode === 'single') {
        renderPage(currentPage);
      } else {
        scheduleRender();
      }

      // ---- 监听滚动以清理远离视口的页面 ----
      onScroll = () => {
        if (scrollTimer) clearTimeout(scrollTimer);
        scrollTimer = setTimeout(scheduleRender, 150);
      };
      container.addEventListener('scroll', onScroll, { passive: true });

      // ---- 活跃页面追踪（scroll 模式）----
      if (mode === 'scroll' && onActivePageChange) {
        // 延迟设置，等占位符全部挂载
        setTimeout(() => {
          if (cancelled) return;
          activeObserver = new IntersectionObserver(
            (entries) => {
              let best: { page: number; ratio: number } | null = null;
              for (const entry of entries) {
                const pn = parseInt((entry.target as HTMLElement).dataset.pageNumber || '0');
                if (pn > 0 && entry.intersectionRatio > (best?.ratio || 0)) {
                  best = { page: pn, ratio: entry.intersectionRatio };
                }
              }
              if (best && best.ratio > 0) onActivePageChange(best.page);
            },
            { root: container, threshold: [0, 0.25, 0.5, 0.75, 1] }
          );
          for (const w of wrapperMap.values()) activeObserver.observe(w);
        }, 100);
      }

    };

    load().catch((err) => {
      console.error('[PdfPreview] 加载失败:', err);
      if (containerRef.current) {
        containerRef.current.innerHTML = `<div class="p-8 text-center text-red-600 text-sm font-medium">加载失败: ${err}</div>`;
      }
    });

    return () => {
      cancelled = true;
      if (onScroll && containerRef.current) {
        containerRef.current.removeEventListener('scroll', onScroll);
      }
      if (scrollTimer) clearTimeout(scrollTimer);
      visibilityObserver?.disconnect();
      activeObserver?.disconnect();
      pdfDoc?.destroy();
    };
  }, [filePath, mode, currentPage, pageRotations, onActivePageChange, resizeKey]);

  return (
    <div
      ref={containerRef}
      className="flex flex-col items-center overflow-auto"
      style={{ height: '100%', minHeight: '500px', background: '#e5e5e5', scrollbarGutter: 'stable' }}
    />
  );
}
