import React from 'react';
import type {Meta, Visual} from '../schema';

import {IconHero} from './IconHero';
import {Receipt} from './Receipt';
import {Bars} from './Bars';
import {Checklist} from './Checklist';
import {Jars} from './Jars';
import {CoinJar} from './CoinJar';
import {Balance} from './Balance';
import {Compare} from './Compare';
import {Choice} from './Choice';
import {Progress} from './Progress';
import {Quote} from './Quote';
import {Stat} from './Stat';
import {Items} from './Items';
import {Outro} from './Outro';
import {ChessBoard} from './ChessBoard';

/** Maps a scene's `visual.type` to its animated component. */
export const VisualRenderer: React.FC<{
  visual: Visual;
  meta: Meta;
  previousFen?: string;
}> = ({visual, meta, previousFen}) => {
  switch (visual.type) {
    case 'icon':
      return <IconHero visual={visual} />;
    case 'receipt':
      return <Receipt visual={visual} />;
    case 'bars':
      return <Bars visual={visual} />;
    case 'checklist':
      return <Checklist visual={visual} />;
    case 'jars':
      return <Jars visual={visual} />;
    case 'jar':
      return <CoinJar visual={visual} />;
    case 'balance':
      return <Balance visual={visual} />;
    case 'compare':
      return <Compare visual={visual} />;
    case 'choice':
      return <Choice visual={visual} />;
    case 'progress':
      return <Progress visual={visual} />;
    case 'quote':
      return <Quote visual={visual} />;
    case 'stat':
      return <Stat visual={visual} />;
    case 'items':
      return <Items visual={visual} />;
    case 'outro':
      return <Outro visual={visual} meta={meta} />;
    case 'chess':
      return <ChessBoard visual={visual} previousFen={previousFen} />;
    case 'ranking':
      return null;
    default: {
      const _exhaustive: never = visual;
      return _exhaustive;
    }
  }
};
