'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useLocale } from '@/i18n/provider';
import { t } from '@/i18n/t';
import { messages } from './i18n';
import { Swiper, SwiperSlide } from 'swiper/react';
import { EffectCards, Autoplay } from 'swiper/modules';
import type { Swiper as SwiperInstance } from 'swiper';
import 'swiper/swiper.css';
import 'swiper/css/effect-cards';

export type HomeHeroSlide = {
  title: string;
  copy: string;
  score: number;
  rank: 'SS' | 'S' | 'A' | 'B' | 'C';
  href: string;
  /** 背景に使う画像（全幅表示のため大きめ） */
  image: string;
  /** カード（幅 220〜260px）に使う縮小画像。未設定なら `image` を使う */
  cardImage?: string;
};

export type HomeHeroProps = {
  slides: HomeHeroSlide[];
};

const SWIPER_MODULES = [EffectCards, Autoplay];

const FALLBACK_SLIDES: HomeHeroSlide[] = [
  {
    title: 'KatsumaScore',
    copy: '',
    score: 3,
    rank: 'A',
    href: '/',
    image: '/images/mock-image.webp',
  },
];

/** 表示枚数の上限。どのスライドを出すかはサーバー側（buildHeroFromPosts）で決める */
const DISPLAY_COUNT = 3;

const RANK_CLASS_MAP: Record<HomeHeroSlide['rank'], string> = {
  SS: 'homeHero__rank--ss',
  S: 'homeHero__rank--s',
  A: 'homeHero__rank--a',
  B: 'homeHero__rank--b',
  C: 'homeHero__rank--c',
};

export const HomeHero = ({ slides }: HomeHeroProps) => {
  const locale = useLocale();
  const [activeIndex, setActiveIndex] = useState(0);
  // 2枚目以降の背景画像は透明で見えないため、ページの読み込みが終わってから取得する。
  // 最初に見える 1 枚目の画像と通信を取り合わないようにし、Speed Index を改善する。
  const [isPageLoaded, setIsPageLoaded] = useState(false);

  const scoreBlockRef    = useRef<HTMLDivElement>(null);
  const textBlockRef     = useRef<HTMLDivElement>(null);
  const scoreNumRef      = useRef<HTMLDivElement>(null);
  const swiperRef        = useRef<SwiperInstance | null>(null);
  const gsapRef          = useRef<typeof import('gsap').gsap | null>(null);
  const tlRef            = useRef<{ kill: () => void } | null>(null);
  const isAnimatingRef   = useRef(false);
  const prefixClassName = 'homeHero';

  // 乱数を使うと SSR と hydration で内容が食い違うため、受け取った順に先頭から使う
  const slideList = (Array.isArray(slides) && slides.length > 0 ? slides : FALLBACK_SLIDES).slice(0, DISPLAY_COUNT);
  const current = slideList[activeIndex] ?? slideList[0];
  const rankClassName = RANK_CLASS_MAP[current.rank] ?? RANK_CLASS_MAP.A;
  const displayScore = Number.isFinite(current.score) ? current.score : 0;
  const shortCopy = current.copy.length > 22 ? `${current.copy.slice(0, 22)}...` : current.copy;

  const animateOut = (onComplete: () => void) => {
    const g = gsapRef.current;
    if (!g) {
      onComplete();
      return;
    }
    if (tlRef.current) tlRef.current.kill();
    g.to([scoreBlockRef.current, textBlockRef.current], {
      opacity: 0, y: 12, duration: 0.25,
      onComplete,
    });
  };

  const animateIn = (score: number) => {
    const g = gsapRef.current;
    const targetScore = Number.isFinite(score) ? score : 0;
    if (scoreNumRef.current) scoreNumRef.current.textContent = '0.0';
    if (!g) {
      if (scoreNumRef.current) scoreNumRef.current.textContent = targetScore.toFixed(1);
      return;
    }

    const counter = { val: 0 };
    const tl = g.timeline();
    tlRef.current = tl;
    tl.to(scoreBlockRef.current, { opacity: 1, y: 0, duration: 0.4 }, '+=0.05')
      .to(counter, {
        val: targetScore,
        duration: 1.0,
        ease: 'power3.out',
        onUpdate: () => {
          if (scoreNumRef.current) scoreNumRef.current.textContent = counter.val.toFixed(1);
        },
      }, '-=0.5')
      .to(textBlockRef.current, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, '-=0.7');
  };

  // 初回は SSR の HTML をそのまま見せる（Speed Index のため、GSAP 到着まで隠さない）。
  // GSAP はスライド切り替えの演出にだけ使うので、ブラウザが空いてから読み込む。
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void import('gsap')
        .then(({ gsap }) => {
          if (!cancelled) gsapRef.current = gsap;
        })
        .catch(() => {
          // 読み込めなくても切り替えは animateOut / animateIn の非 GSAP 経路で動く
        });
    };
    const canIdle = typeof window.requestIdleCallback === 'function';
    const handle = canIdle
      ? window.requestIdleCallback(load, { timeout: 3000 })
      : window.setTimeout(load, 1500);
    return () => {
      cancelled = true;
      if (canIdle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
    };
  }, []);

  useEffect(() => {
    const markLoaded = () => setIsPageLoaded(true);
    if (document.readyState === 'complete') {
      markLoaded();
      return;
    }
    window.addEventListener('load', markLoaded, { once: true });
    return () => window.removeEventListener('load', markLoaded);
  }, []);

  // 自動切り替えは、ユーザーが最初に操作（スクロール・タップ・キー入力）してから始める。
  // 読み込み直後に切り替わると、背景の入れ替えやスコアの数え上げで画面が変わり続け、
  // 表示が完了しない扱いになって Speed Index が悪化するため。
  useEffect(() => {
    const events = ['scroll', 'pointerdown', 'touchstart', 'keydown', 'wheel'] as const;
    const startAutoplay = () => {
      events.forEach((name) => window.removeEventListener(name, startAutoplay));
      const swiper = swiperRef.current;
      if (swiper && !swiper.destroyed) swiper.autoplay.start();
    };
    events.forEach((name) => window.addEventListener(name, startAutoplay, { passive: true }));
    return () => events.forEach((name) => window.removeEventListener(name, startAutoplay));
  }, []);

  const handleSlideChange = (realIndex: number) => {
    if (isAnimatingRef.current) return;
    isAnimatingRef.current = true;
    animateOut(() => {
      setActiveIndex(realIndex);
      isAnimatingRef.current = false;
    });
  };

  // activeIndex が変わったらアニメーションIn（初回描画では動かさない）
  const isFirstRenderRef = useRef(true);
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    animateIn(slideList[activeIndex].score);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  return (
    <section
      data-component='HomeHero'
      className={prefixClassName}
      aria-label={t(messages, ['section', 'ariaLabel'], locale)}
    >
      {/* 背景レイヤー */}
      <div className={`${prefixClassName}__bg`} aria-hidden='true'>
        {slideList.map((slide, i) => (
          <div key={`${prefixClassName}__bg-${i}`} className={`${prefixClassName}__bgOverlay`}>
            {/* 読み込み完了前でも、切り替わって表示中になったスライドの画像はすぐ取得する */}
            {(i === 0 || i === activeIndex || isPageLoaded) && (
              <Image
                src={slide.image}
                alt=''
                fill
                sizes='100vw'
                className={`${prefixClassName}__bgImg${i === activeIndex ? ' is-active' : ''}`}
                // 1枚目は LCP。preload（旧 priority）は優先度が付かないため、本文の img を高優先度で取得させる
                loading={i === 0 ? 'eager' : 'lazy'}
                fetchPriority={i === 0 ? 'high' : 'auto'}
              />
            )}
          </div>
        ))}
      </div>

      {/* コンテンツ */}
      <div className={`${prefixClassName}__inner`}>

        {/* Left: テキスト */}
        <div className={`${prefixClassName}__left`}>
          {/* スコア */}
          <div className={`${prefixClassName}__scoreBlock ${rankClassName}`} ref={scoreBlockRef}>
            <div className={`${prefixClassName}__scoreCard`}>
              <span className={`${prefixClassName}__scoreLabel`}>KATSUMASCORE</span>
              <div ref={scoreNumRef} className={`${prefixClassName}__scoreVal`}>
                {displayScore.toFixed(1)}
              </div>
              <span className={`${prefixClassName}__scoreRank`}>
                {current.rank} RANK
              </span>
            </div>            
          </div>

          {/* テキスト */}
          <div className={`${prefixClassName}__textBlock`} ref={textBlockRef}>
            <p className={`${prefixClassName}__copy`}>{shortCopy}</p>
            <p className={`${prefixClassName}__copySub`}>
              {t(messages, ['copy', 'subline'], locale)}
            </p>
            <h2 className={`${prefixClassName}__title`}>{current.title}</h2>
            <Link href={current.href} className={`${prefixClassName}__readReview`}>
              {t(messages, ['cta', 'readReview'], locale)}
            </Link>
          </div>
        </div>

        {/* Right: Swiper Cards */}
        <div className={`${prefixClassName}__right`}>
          <Swiper
            modules={SWIPER_MODULES}
            effect='cards'
            grabCursor
            loop={false}
            autoplay={{
              delay: 5000,
              disableOnInteraction: false,
              pauseOnMouseEnter: false
            }}
            className={`${prefixClassName}__swiper`}
            onSwiper={(swiper) => {
              swiperRef.current = swiper;
              // 自動切り替えは最初の操作まで止めておく（下の useEffect で開始する）
              swiper.autoplay.stop();
            }}
            onRealIndexChange={(swiper) => handleSlideChange(swiper.realIndex)}
          >
            {slideList.map((slide, i) => (
              <SwiperSlide key={`${prefixClassName}__card-${i}`} className={`${prefixClassName}__swiperSlide`}>
                <Image
                  src={slide.cardImage ?? slide.image}
                  alt={slide.title}
                  fill
                  sizes='(max-width: 767px) 220px, 260px'
                  className={`${prefixClassName}__swiperImage`}
                  loading={i === 0 ? 'eager' : 'lazy'}
                />
              </SwiperSlide>
            ))}
          </Swiper>
        </div>

      </div>
    </section>
  );
};
