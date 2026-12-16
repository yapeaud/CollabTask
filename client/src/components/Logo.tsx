import logoUrl from '../assets/img/logo.png'

/*
 * Le fichier logo.png (612×408) contient le logo (351×136, en x=149, y=131)
 * entouré de marges transparentes. On n'affiche que la zone utile, sans modifier l'image :
 * le conteneur a les proportions du logo et l'image est décalée et agrandie en conséquence.
 */
const IMAGE = { width: 612, height: 408 }
const VISIBLE = { x: 149, y: 131, width: 351, height: 136 }

interface LogoProps {
  className?: string
}

export function Logo({ className = 'w-40' }: LogoProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl ${className}`}
      style={{ aspectRatio: `${VISIBLE.width} / ${VISIBLE.height}` }}
    >
      <img
        src={logoUrl}
        alt="CollabTask"
        className="absolute max-w-none select-none"
        draggable={false}
        style={{
          width: `${(IMAGE.width / VISIBLE.width) * 100}%`,
          left: `${(-VISIBLE.x / VISIBLE.width) * 100}%`,
          top: `${(-VISIBLE.y / VISIBLE.height) * 100}%`,
        }}
      />
    </div>
  )
}
