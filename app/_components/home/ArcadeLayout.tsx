import { PageContainer, ArcadeFrame, Scanline, Header, Title, Subtitle, InsertCoinText, ArcadeCabinet, ButtonDecoration, Joystick, ControlsContainer, CoinSlot, MarqueeText, ArcadeLayoutProps } from './ArcadeStyles';
import { useArcadeClickSound } from './useArcadeClickSound';
export const ArcadeLayout = ({ children, headerContent, title, fullscreenGame = false }: ArcadeLayoutProps) => {
  const playClick = useArcadeClickSound();

  if (fullscreenGame) {
    return <PageContainer as="main" $fullscreen>{children}</PageContainer>;
  }
  return (
    <PageContainer>
      <ArcadeCabinet data-testid="arcade-cabinet">
        <main style={{ display: 'contents' }}>
          <MarqueeText>ARCADE</MarqueeText>
          <Joystick aria-label="Joystick" aria-hidden="true" tabIndex={-1} onClick={playClick} />
          <CoinSlot />
          <ControlsContainer>
            <ButtonDecoration>
              <button aria-label="Arcade button 1" aria-hidden="true" tabIndex={-1} onClick={playClick} />
              <button aria-label="Arcade button 2" aria-hidden="true" tabIndex={-1} onClick={playClick} />
              <button aria-label="Arcade button 3" aria-hidden="true" tabIndex={-1} onClick={playClick} />
              <button aria-label="Arcade button 4" aria-hidden="true" tabIndex={-1} onClick={playClick} />
            </ButtonDecoration>
          </ControlsContainer>

          <ArcadeFrame>
            <Scanline />
            {headerContent}

            {children}

            {!title && (
              <Header style={{ marginTop: '28px', marginBottom: 0 }}>
                <Title>
                  <>
                    <span>🕹️</span>
                    <span>PLAY</span>
                    <span>🕹️</span>
                  </>
                </Title>
                <Subtitle>Select Your Game</Subtitle>
              </Header>
            )}

            {title && (
              <Header>
                <Title><span>{title}</span></Title>
              </Header>
            )}

            {!title && <InsertCoinText>INSERT COIN TO PLAY</InsertCoinText>}
          </ArcadeFrame>
        </main>
      </ArcadeCabinet>
    </PageContainer>
  );
};
