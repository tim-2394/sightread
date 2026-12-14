import { index, prefix, route, type RouteConfig } from '@react-router/dev/routes'

export default [
  index('./home/page.tsx'),
  route('about', './about/page.tsx'),
  route('start', './start/page.tsx'),
  route('hands', './hands/page.tsx'),
  route('rhythm', './rhythm/page.tsx'),
  route('workflow', './workflow/page.tsx'),
  route('beats', './beats/page.tsx'),
  route('sequencer', './sequencer/page.tsx'),
  route('daw', './daw/page.tsx'),
  route('quiz', './quiz/page.tsx'),
  route('sprint', './sprint/page.tsx'),
  route('learn', './learn/page.tsx'),
  route('chords', './chords/page.tsx'),
  route('scales', './scales/page.tsx'),
  route('jam', './jam/page.tsx'),
  route('freeplay', './freeplay/page.tsx'),
  route('play', './play/page.tsx'),
  route('songs', './songs/page.tsx'),
  ...prefix('training', [
    route('phrases', './training/phrases/page.tsx'),
    route('speed', './training/speed/page.tsx'),
  ]),
] satisfies RouteConfig
