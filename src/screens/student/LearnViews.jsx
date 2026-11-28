import { useEffect, useRef, useState } from 'react';
import { useT } from '../../store.js';
import { Sym } from '../../components.jsx';
import { speak, stopSpeaking, vibrate } from '../../tts.js';

/** Flashcard: picture on the front; tap to flip and see/hear the words. */
export function FlipCard({ item, text, onDone, doneLabel, say }) {
  const { t } = useT();
  const [flipped, setFlipped] = useState(false);
  useEffect(() => setFlipped(false), [text]);
  return (
    <div className="flip-wrap">
      <button className={`flip ${flipped ? 'on' : ''}`} onClick={() => { setFlipped(!flipped); if (!flipped) say?.(text); }} aria-label={t('tapToFlip')}>
        <span className="face front">
          <Sym item={item} />
          <span className="hint">👆 {t('tapToFlip')}</span>
        </span>
        <span className="face back">
          <Sym item={item} className="small-sym" />
          <span className="txt">{text}</span>
        </span>
      </button>
      {onDone && (
        <button className="btn ok lg block" style={{ marginTop: 16, minHeight: 72, fontSize: 24 }} onClick={() => { vibrate(40); onDone(); }}>
          {doneLabel} ✓
        </button>
      )}
    </div>
  );
}

/**
 * "Video" learning style: an animated, narrated sequence that plays step by step like a short
 * video (with a real video clip when one was attached to the activity).
 * slides: [{ emoji, img, video, text }]
 */
export function Player({ slides, lang, startAt = 0, onFinished }) {
  const { t } = useT();
  const [i, setI] = useState(startAt);
  const [playing, setPlaying] = useState(false);
  const runId = useRef(0);
  const slide = slides[i];

  useEffect(() => { setI(startAt); }, [startAt, slides.length]);
  useEffect(() => () => { runId.current++; stopSpeaking(); }, []);

  useEffect(() => {
    if (!playing || !slide) return;
    const my = ++runId.current;
    (async () => {
      if (slide.video) return; // the <video> element advances on 'ended'
      await speak(slide.text, lang);
      await new Promise((r) => setTimeout(r, 700));
      if (runId.current !== my) return;
      if (i < slides.length - 1) setI(i + 1);
      else { setPlaying(false); onFinished?.(); }
    })();
  }, [playing, i]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!slide) return null;
  return (
    <div className="player">
      <div className="player-bars">
        {slides.map((_, k) => <span key={k} className={k < i ? 'done' : k === i ? (playing ? 'cur run' : 'cur') : ''} />)}
      </div>
      <div className="player-stage" key={i}>
        {slide.video ? (
          <video src={slide.video} controls playsInline autoPlay={playing}
            onEnded={() => (i < slides.length - 1 ? setI(i + 1) : (setPlaying(false), onFinished?.()))} />
        ) : (
          <>
            <Sym item={slide} />
            <div className="player-txt">{slide.text}</div>
          </>
        )}
      </div>
      <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
        <button className="iconbtn" onClick={() => { runId.current++; stopSpeaking(); setI(Math.max(0, i - 1)); }} aria-label="previous">⏮</button>
        <button className="btn primary lg" style={{ minWidth: 170 }} onClick={() => { if (playing) { runId.current++; stopSpeaking(); } setPlaying(!playing); }}>
          {playing ? `⏸ ${t('pause')}` : `▶ ${t('play')}`}
        </button>
        <button className="iconbtn" onClick={() => { runId.current++; stopSpeaking(); setI(Math.min(slides.length - 1, i + 1)); }} aria-label="next">⏭</button>
      </div>
    </div>
  );
}
