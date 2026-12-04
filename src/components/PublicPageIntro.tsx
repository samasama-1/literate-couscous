import type {ReactNode} from 'react';

export default function PublicPageIntro({eyebrow, title, children}: {eyebrow: string; title: string; children: ReactNode}) {
  return <section className="public-page-intro">
    <div className="container-site">
      <div className="public-page-intro-inner">
        <span className="public-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <div className="public-page-description">{children}</div>
      </div>
    </div>
  </section>;
}
