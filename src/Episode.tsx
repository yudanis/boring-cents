import React, {useMemo} from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {Background, SceneGlow} from './components/Background';
import {Headline} from './components/Headline';
import {KineticCaptions} from './components/KineticCaptions';
import {Splash} from './components/Splash';
import {ProgressBar, Watermark} from './components/Watermark';
import {CLAMP} from './lib/anim';
import {resolveCaptions, type TimedCaption} from './lib/captions';
import {BG, FONT, TEXT, toneRgb} from './lib/theme';
import {getTiming} from './lib/timing';
import {parseScript, type Meta, type Scene, type ScriptInput, type Settings} from './schema';
import {VisualRenderer} from './visuals';
import {RankingRace} from './visuals/RankingRace';

const resolveAudio = (src: string): string =>
  /^https?:\/\//.test(src) ? src : staticFile(src.replace(/^\/+/, ''));

const SceneView: React.FC<{
  scene: Scene;
  frames: number;
  settings: Settings;
  meta: Meta;
  hideCaptionsFrom?: number;
  previousFen?: string;
}> = ({scene, frames, settings, meta, hideCaptionsFrom, previousFen}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const isChess = scene.visual.type === 'chess';
  const fadeIn = Math.min(8, Math.max(1, Math.floor(frames / 3)));
  const fadeOut = Math.min(7, Math.max(1, Math.floor(frames / 3)));
  const inOpacity = interpolate(frame, [0, fadeIn], [0, 1], CLAMP);
  const outOpacity = interpolate(frame, [Math.max(0, frames - fadeOut), frames], [1, 0], CLAMP);
  // Chess scenes stay fully opaque between cuts: the board itself animates
  // piece-by-piece from the previous position, so there is no black flicker.
  const opacity = isChess ? 1 : Math.min(inOpacity, outOpacity);

  if (scene.visual.type === 'ranking') {
    return (
      <AbsoluteFill style={{opacity: 1, backgroundColor: '#f2f2f1'}}>
        <RankingRace visual={scene.visual} frames={frames} />
      </AbsoluteFill>
    );
  }

  const glowTone = scene.glow ?? (scene.accent !== 'white' ? scene.accent : 'green');
  const captions: TimedCaption[] = useMemo(
    () => resolveCaptions(scene.captions, frames, fps),
    [scene.captions, frames, fps],
  );

  return (
    <AbsoluteFill style={{opacity}}>
      <SceneGlow toneRgb={toneRgb(glowTone)} frame={frame} />
      <Headline kicker={scene.kicker} text={scene.headline} tone={scene.accent} />
      <div
        style={{
          position: 'absolute',
          left: 24,
          right: 24,
          top: 392,
          height: 1010,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <VisualRenderer visual={scene.visual} meta={meta} previousFen={previousFen} />
      </div>
      {scene.note ? (
        <div
          style={{
            position: 'absolute',
            left: 70,
            right: 70,
            top: 1396,
            textAlign: 'center',
            fontSize: 24,
            fontWeight: 500,
            lineHeight: 1.4,
            color: 'rgba(255,255,255,0.42)',
            letterSpacing: '0.005em',
          }}
        >
          {scene.note}
        </div>
      ) : null}
      <KineticCaptions
        captions={captions}
        mode={settings.captionMode}
        frame={frame}
        hideFrom={hideCaptionsFrom}
      />
    </AbsoluteFill>
  );
};

/**
 * Main composition. Every scene is a timed <Sequence>; the backdrop,
 * progress bar and channel watermark stay on screen between scenes.
 */
export const Episode: React.FC<{script: ScriptInput}> = ({script: rawScript}) => {
  const script = useMemo(() => parseScript(rawScript), [rawScript]);
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const timing = useMemo(() => getTiming(script), [script]);
  const {settings, meta, scenes} = script;
  const music = settings.music;

  const lastScene = scenes[scenes.length - 1];
  const lastTiming = timing.scenes[timing.scenes.length - 1];
  const isOutro = lastScene.visual.type === 'outro';
  const splashFrames =
    isOutro && settings.splashSeconds > 0
      ? Math.min(lastTiming.frames - 1, Math.round(settings.splashSeconds * fps))
      : 0;

  // Active scene determines the base spotlight colour.
  let activeIndex = scenes.length - 1;
  for (let i = 0; i < timing.scenes.length; i++) {
    const t = timing.scenes[i];
    if (frame >= t.start && frame < t.start + t.frames) {
      activeIndex = i;
      break;
    }
  }
  const activeScene = scenes[activeIndex];
  const glowTone =
    activeScene.glow ?? (activeScene.accent !== 'white' ? activeScene.accent : 'green');
  const rgb = toneRgb(glowTone);

  return (
    <AbsoluteFill style={{backgroundColor: BG, fontFamily: FONT, color: TEXT, overflow: 'hidden'}}>
      <Background frame={frame} toneRgb={rgb} />

      {music ? (
        <Audio
          src={resolveAudio(music.src)}
          loop
          loopVolumeCurveBehavior="extend"
          volume={(f) => {
            // Fade the beat out over the final ~0.9s instead of stopping abruptly.
            const fadeFrames = Math.max(1, Math.round(fps * 0.9));
            const remaining = timing.total - 1 - f;
            const fade = Math.min(1, Math.max(0, remaining / fadeFrames));
            return music.volume * fade;
          }}
        />
      ) : null}

      {settings.showProgress ? (
        <ProgressBar progress={frame / Math.max(1, timing.total - 1)} toneRgb={rgb} />
      ) : null}

      {timing.scenes.map((t, i) => {
        const scene = scenes[i];
        const previousScene = i > 0 ? scenes[i - 1] : null;
        let previousFen: string | undefined;
        if (previousScene?.visual.type === 'chess') {
          const prevFrames = previousScene.visual.frames;
          previousFen = prevFrames?.length
            ? prevFrames[prevFrames.length - 1].fen
            : previousScene.visual.fen;
        }
        const sceneOutro = scene.visual.type === 'outro';
        const hideFrom =
          sceneOutro && splashFrames > 0 ? Math.max(0, t.frames - splashFrames) : undefined;
        return (
          <Sequence
            key={i}
            from={t.start}
            durationInFrames={t.frames}
            name={`#${i + 1} · ${scene.headline || scene.visual.type}`}
          >
            <SceneView
              scene={scene}
              frames={t.frames}
              settings={settings}
              meta={meta}
              hideCaptionsFrom={hideFrom}
              previousFen={previousFen}
            />
            {scene.voiceover ? <Audio src={resolveAudio(scene.voiceover)} volume={1} /> : null}
          </Sequence>
        );
      })}

      {settings.showLiveOverlay ? (
        <Watermark
          brand={settings.watermark}
          handle={settings.watermarkHandle ?? meta.host.handle}
        />
      ) : null}

      {isOutro && splashFrames > 0 ? (
        <Sequence
          from={timing.total - splashFrames}
          durationInFrames={splashFrames}
          name="End splash"
        >
          <Splash brand={settings.watermark} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};
