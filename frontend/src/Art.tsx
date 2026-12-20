export function Art({ kind }: { kind: number }) {
  const [ink, base, light, dark] = [
    ["#087963", "#63d6b4", "#c4f5e4", "#14a784"],
    ["#b96120", "#ffb75f", "#ffe4bb", "#f88b37"],
    ["#2354ac", "#83b5ff", "#d3eaff", "#4487e8"],
    ["#6d43ad", "#b6a1ff", "#e9dfff", "#8b66de"],
  ][kind];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 116 90"
      className="art"
      stroke={ink}
      strokeWidth="1.55"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path
        d="M15 57Q7 23 39 18T88 13Q113 20 104 55T59 77Q20 88 15 57"
        fill={light}
        opacity=".52"
        stroke="none"
      />
      <ellipse
        cx="58"
        cy="74"
        rx="42"
        ry="5"
        fill={base}
        opacity=".32"
        stroke="none"
      />
      {kind === 0 &&
        [2, 1, 0].map((i) => (
          <g
            transform={"translate(" + (i === 1 ? -3 : 0) + " " + i * 13 + ")"}
            key={i}
          >
            <path d="M22 29L66 12L96 24L54 42Z" fill={i === 1 ? light : base} />
            <path
              d="M22 29L54 42L54 55L22 43Q15 36 22 29Z"
              fill={i === 1 ? base : dark}
            />
            <path
              d="M54 42L96 24Q104 30 97 37L54 55Q47 50 54 42Z"
              fill={i === 1 ? "#f2fffa" : light}
            />
            <path d="M91 31L58 46Q54 48 58 50L93 35" fill="none" />
            <path d="M37 24L68 36L78 32L48 19Z" fill="#f4fffa" />
            <path d="M68 36v10l5-4 5 1V32" fill="white" />
          </g>
        ))}
      {kind === 1 && (
        <g>
          <path d="M28 39L51 16L74 38V74H28Z" fill={light} />
          <path d="M74 38L94 33V68L74 74Z" fill={base} />
          <path d="M51 14L73 11L100 35L77 42Z" fill={dark} />
          <path
            d="M20 41L48 14Q50 12 54 15L80 40L75 45L51 22L25 46Z"
            fill={base}
          />
          <path d="M51 52C28 39 48 29 51 39C57 29 74 40 51 52" fill={dark} />
          <path d="M44 74V57H58V74Z" fill={base} />
          <path d="M40 74H66M83 47l6-2v10l-6 2Z" fill="white" />
          <path
            d="M21 69C11 67 14 55 19 55C17 46 30 41 31 57C40 59 34 70 29 69Z"
            fill={base}
          />
          <path d="M25 74V58M25 64l4-4" />
        </g>
      )}
      {kind === 2 && (
        <g>
          <path d="M14 26L35 16L76 25L57 36Z" fill={light} />
          <path d="M14 26L57 36V68L14 58Z" fill={base} />
          <path d="M57 36L76 25V54L57 68Z" fill={dark} />
          <path d="M58 67V43L76 33L89 36L100 49V64L81 74Z" fill={base} />
          <path d="M58 43L72 46L81 58V74L58 68Z" fill={dark} />
          <path d="M74 46L89 39L97 49L81 56Z" fill="#f4fbff" />
          <path d="M62 48L70 50L76 58L62 55Z" fill={light} />
          <path d="M15 54L57 64M85 63L96 57M86 67L96 61" fill="none" />
          {[26, 67, 91].map((x, i) => (
            <g key={x}>
              <circle cx={x} cy={[61, 71, 67][i]} r="7" fill={ink} />
              <circle cx={x} cy={[61, 71, 67][i]} r="3.6" fill="white" />
            </g>
          ))}
          <path d="M35 54C16 39 32 36 35 43C40 36 54 46 35 54Z" fill="white" />
        </g>
      )}
      {kind === 3 && (
        <g>
          {[31, 85, 58].map((x, i) => (
            <g
              key={x}
              transform={"translate(" + x + " " + (i === 2 ? 6 : -2) + ")"}
            >
              <path
                d="M-18 61V51C-18 32 18 32 18 51V61Q0 70-18 61Z"
                fill={i === 2 ? dark : base}
              />
              <path d="M-10 63V54M10 63V54" />
              <circle cy="26" r="11" fill={light} />
              <path
                d={
                  i === 0
                    ? "M-11 28Q-16 9 3 13Q14 14 11 27L2 22Z"
                    : "M-11 27Q-13 12 2 14Q14 12 11 27L6 22Q-4 26-8 22Z"
                }
                fill={ink}
              />
              {i === 2 && (
                <path
                  d="M0 57C-16 44-2 42 0 48C5 41 14 48 0 57Z"
                  fill="white"
                />
              )}
            </g>
          ))}
        </g>
      )}
      <path d="M13 15v7M9.5 18.5h7M96 12v6M93 15h6" stroke={dark} />
      <circle cx="7" cy="45" r="2" stroke="none" fill={base} />
    </svg>
  );
}
