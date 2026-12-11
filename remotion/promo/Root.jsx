import React from 'react';
import { Composition } from 'remotion';
import { PROMO_FRAMES, Promo, SAAS_FRAMES, Walkthrough } from './videos';

export function PromoRoot() {
  return (
    <>
      <Composition id="PromoWide" component={Promo} durationInFrames={PROMO_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ layout: 'wide' }} />
      <Composition id="PromoTall" component={Promo} durationInFrames={PROMO_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ layout: 'tall' }} />
      <Composition id="WalkthroughWide" component={Walkthrough} durationInFrames={SAAS_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ layout: 'wide' }} />
      <Composition id="WalkthroughTall" component={Walkthrough} durationInFrames={SAAS_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ layout: 'tall' }} />
    </>
  );
}
