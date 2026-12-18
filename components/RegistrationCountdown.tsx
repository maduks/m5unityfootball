'use client'

import { useEffect, useRef, useState } from 'react'

interface RegistrationCountdownProps {
  /** ISO-like local datetime string, e.g. 2026-12-26T23:59:59 */
  deadline: string
  onClosed?: () => void
}

export default function RegistrationCountdown({ deadline, onClosed }: RegistrationCountdownProps) {
  const deadlineMs = new Date(deadline).getTime()
  const onClosedRef = useRef(onClosed)
  onClosedRef.current = onClosed

  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  })
  const [isClosed, setIsClosed] = useState(false)

  useEffect(() => {
    let closedNotified = false

    const calculateTimeLeft = () => {
      const difference = deadlineMs - Date.now()

      if (difference <= 0) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0, closed: true }
      }

      return {
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((difference % (1000 * 60)) / 1000),
        closed: false,
      }
    }

    const apply = () => {
      const next = calculateTimeLeft()
      setTimeLeft({
        days: next.days,
        hours: next.hours,
        minutes: next.minutes,
        seconds: next.seconds,
      })
      if (next.closed) {
        setIsClosed(true)
        if (!closedNotified) {
          closedNotified = true
          onClosedRef.current?.()
        }
        return false
      }
      return true
    }

    if (!apply()) return

    const timer = setInterval(() => {
      if (!apply()) clearInterval(timer)
    }, 1000)

    return () => clearInterval(timer)
  }, [deadlineMs])

  return (
    <div
      className="wow fadeInUp"
      data-wow-delay="0.6s"
      style={{
        marginTop: '40px',
        padding: '30px 20px',
        background: 'linear-gradient(135deg, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0.05) 100%)',
        borderRadius: '20px',
        border: '3px solid rgba(255,255,255,0.3)',
        backdropFilter: 'blur(10px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      }}
    >
      <h4
        style={{
          color: 'var(--white-grey)',
          marginBottom: '25px',
          fontSize: '24px',
          fontWeight: 'bold',
          fontFamily: 'var(--font-bebas-neue)',
          textAlign: 'center',
          letterSpacing: '2px',
          textTransform: 'uppercase',
        }}
      >
        Registration Closes In:
      </h4>
      {isClosed ? (
        <div
          style={{
            textAlign: 'center',
            color: '#ff4444',
            fontSize: '32px',
            fontWeight: 'bold',
            fontFamily: 'var(--font-bebas-neue)',
            letterSpacing: '2px',
            textShadow: '2px 2px 4px rgba(0,0,0,0.5)',
          }}
        >
          Registration Closed
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '1px',
            flexWrap: 'nowrap',
            alignItems: 'center',
            overflowX: 'auto',
            padding: '0 10px',
          }}
        >
          {(
            [
              ['Days', timeLeft.days],
              ['Hours', timeLeft.hours],
              ['Minutes', timeLeft.minutes],
              ['Seconds', timeLeft.seconds],
            ] as const
          ).map(([label, value]) => (
            <div
              key={label}
              style={{
                textAlign: 'center',
                background: 'linear-gradient(135deg, rgba(255,255,255,0.25) 0%, rgba(255,255,255,0.15) 100%)',
                padding: '5px 12px',
                borderRadius: '12px',
                minWidth: '70px',
                flex: '1 1 0',
                border: '2px solid rgba(255,255,255,0.4)',
                transition: 'transform 0.3s ease',
              }}
            >
              <div
                style={{
                  fontSize: '38px',
                  fontWeight: '800',
                  color: 'var(--accent-color)',
                  fontFamily: 'var(--font-bebas-neue)',
                  lineHeight: '1',
                  textShadow: '2px 2px 4px rgba(0,0,0,0.5)',
                  letterSpacing: '1px',
                }}
              >
                {String(value).padStart(2, '0')}
              </div>
              <div
                style={{
                  fontSize: '13px',
                  color: '#e84d01',
                  marginTop: '8px',
                  fontWeight: 'bold',
                  fontFamily: 'var(--font-bebas-neue)',
                  letterSpacing: '0.5px',
                  textTransform: 'uppercase',
                }}
              >
                {label}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
