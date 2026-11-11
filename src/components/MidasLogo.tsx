import Image from 'next/image'

export function MidasLogo({ size = 'header' }: { size?: 'header' | 'login' }) {
  return (
    <span
      className={`relative block shrink-0 ${size === 'login' ? 'h-24 w-24' : 'h-14 w-14 max-sm:h-12 max-sm:w-12'}`}
      role="img"
      aria-label="MIDAS SIEM: abeja con lupa"
    >
      <Image
        className="midas-logo-light h-full w-full object-contain"
        src="/brand/midas-bee-light.png"
        alt=""
        width={219}
        height={211}
        priority
      />
      <Image
        className="midas-logo-dark h-full w-full object-contain"
        src="/brand/midas-bee-dark.png"
        alt=""
        width={219}
        height={211}
        priority
      />
    </span>
  )
}
