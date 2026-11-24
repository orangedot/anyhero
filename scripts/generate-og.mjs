import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const rootDir = process.cwd();
const fontsDir = path.join(rootDir, 'scripts', 'fonts');
const outputPath = path.join(rootDir, 'public', 'og-image.png');

const interRegular = fs.readFileSync(path.join(fontsDir, 'inter-regular.woff'));
const interBold = fs.readFileSync(path.join(fontsDir, 'inter-bold.woff'));

const tineSpecs = [
  { h: 46, color: '#3F3F46', glow: false },
  { h: 62, color: '#3F3F46', glow: false },
  { h: 80, color: '#52525B', glow: false },
  { h: 98, color: '#52525B', glow: false },
  { h: 118, color: '#52525B', glow: false },
  { h: 140, color: '#2FA89B', glow: false },
  { h: 162, color: '#2FA89B', glow: true },
  { h: 184, color: '#5EEAD4', glow: true },
  { h: 204, color: '#5EEAD4', glow: true },
  { h: 184, color: '#5EEAD4', glow: true },
  { h: 162, color: '#2FA89B', glow: true },
  { h: 140, color: '#2FA89B', glow: false },
  { h: 118, color: '#52525B', glow: false },
  { h: 98, color: '#52525B', glow: false },
  { h: 80, color: '#52525B', glow: false },
  { h: 62, color: '#3F3F46', glow: false },
  { h: 46, color: '#3F3F46', glow: false }
];

const element = {
  type: 'div',
  props: {
    style: {
      width: '1200px',
      height: '630px',
      backgroundColor: '#0E0E10',
      padding: '36px',
      display: 'flex',
      fontFamily: 'Inter'
    },
    children: {
      type: 'div',
      props: {
        style: {
          width: '100%',
          height: '100%',
          backgroundColor: '#161618',
          border: '1px solid #2A2A2E',
          borderRadius: '24px',
          padding: '52px 64px 0 64px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden'
        },
        children: [
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                flexDirection: 'column'
              },
              children: [
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      marginBottom: '34px'
                    },
                    children: [
                      {
                        type: 'div',
                        props: {
                          style: {
                            width: '18px',
                            height: '18px',
                            borderRadius: '9999px',
                            backgroundColor: '#2FA89B',
                            boxShadow: '0 0 22px rgba(94, 234, 212, 0.75)'
                          }
                        }
                      },
                      {
                        type: 'span',
                        props: {
                          style: {
                            fontSize: '20px',
                            fontWeight: 700,
                            letterSpacing: '0.08em',
                            color: '#FAFAFA'
                          },
                          children: 'ANYHERO'
                        }
                      }
                    ]
                  }
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '46px',
                      fontWeight: 700,
                      lineHeight: 1.15,
                      letterSpacing: '-0.02em',
                      color: '#FAFAFA',
                      maxWidth: '960px'
                    },
                    children: 'Tuner, Studio & Rhythm Trainer for Kalimbas & Custom Scales'
                  }
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '22px',
                      fontWeight: 400,
                      lineHeight: 1.4,
                      color: '#A1A1AA',
                      marginTop: '18px'
                    },
                    children: 'Kalimbas & custom scales · Real-time pitch detection · Studio & rhythm trainer'
                  }
                }
              ]
            }
          },
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                gap: '16px',
                height: '216px',
                width: '100%'
              },
              children: tineSpecs.map((tine) => ({
                type: 'div',
                props: {
                  style: {
                    width: '32px',
                    height: `${tine.h}px`,
                    backgroundColor: tine.color,
                    borderTopLeftRadius: '10px',
                    borderTopRightRadius: '10px',
                    boxShadow: tine.glow ? '0 0 26px rgba(94, 234, 212, 0.45)' : 'none'
                  }
                }
              }))
            }
          }
        ]
      }
    }
  }
};

const svg = await satori(element, {
  width: 1200,
  height: 630,
  fonts: [
    {
      name: 'Inter',
      data: interRegular,
      weight: 400,
      style: 'normal'
    },
    {
      name: 'Inter',
      data: interBold,
      weight: 700,
      style: 'normal'
    }
  ]
});

const resvg = new Resvg(svg, {
  fitTo: {
    mode: 'width',
    value: 1200
  }
});

const pngData = resvg.render();
const pngBuffer = pngData.asPng();
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, pngBuffer);
console.log(`Generated ${outputPath} (${pngBuffer.length} bytes)`);
