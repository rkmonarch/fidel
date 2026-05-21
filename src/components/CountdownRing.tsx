// app/components/CountdownRing.tsx
// Animated SVG ring showing the 30-second TOTP countdown.
// Color transitions: blue → amber (≤8s) → red (≤3s).

import React from 'react'
import { View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { Colors } from '../theme'

interface CountdownRingProps {
  remaining: number
  period?: number
  size?: number
  strokeWidth?: number
}

export function CountdownRing ({
  remaining,
  period = 30,
  size = 44,
  strokeWidth = 3,
}: CountdownRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const progress = Math.max(0, Math.min(1, remaining / period))
  const strokeDashoffset = circumference * (1 - progress)

  let stroke: string = Colors.ringFill
  if (remaining <= 3) stroke = Colors.ringDanger
  else if (remaining <= 8) stroke = Colors.ringWarning

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={Colors.ringTrack}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={stroke}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  )
}
