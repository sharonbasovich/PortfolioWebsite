import { useEffect, useState } from 'react';
import { ProjectLink } from '@src/components/dom/projectWindow/ProjectWindow';
import { featuredProjects } from '@src/constants/projects';
import LionsProjectArt from '@src/pages/components/projects/LionsProjectArt';
import Quote from '@src/pages/components/quote/Index';
import SandTitle from '@src/components/dom/contact/SandTitle';
import { Arrow } from './Opening';
import { Flight, Field } from './Fields';
import s from './studio.module.scss';

function Artwork({ project }) {
  if (project.id === 'lions-robotics')
    return (
      <>
        <span className={s.team} aria-hidden="true">
          82855S
        </span>
        <LionsProjectArt decorative />
      </>
    );
  if (project.id === 'skycell') return <Flight />;
  const compute = project.id === 'uw-hpc';
  return (
    <>
      <Field compute={compute} />
      <img loading="lazy" className={compute ? s.hpc : s.marble} src={project.img} alt="" />
    </>
  );
}
const titles = [['LIONS', 'Robotics'], ['SkyCell'], ['Marble', 'Investments'], ['UW HPC']];

export function Exhibition() {
  return (
    <>
      <Quote />
      <section className={s.gallery} id="projects" data-region tabIndex={-1}>
        <div className={s.sectionTitle}>
          <h2 data-enter>Projects</h2>
          <nav aria-label="Jump to project" data-enter>
            {featuredProjects.map((p, i) => (
              <a key={p.id} href={'#' + p.id}>
                {i === 0 ? 'LIONS' : i === 2 ? 'Marble' : p.title}
              </a>
            ))}
          </nav>
        </div>
        {featuredProjects.map((project, i) => (
          <article className={s.project} key={project.id} id={project.id} data-case={i} data-track tabIndex={-1}>
            <div className={s.spread}>
              <div className={s.description} data-enter>
                <h3 aria-label={titles[i].join(' ')}>
                  {titles[i].map((word, j) => (
                    <span key={word}>
                      {j ? ' ' : ''}
                      {word}
                    </span>
                  ))}
                </h3>
                <p>{project.summary}</p>
                <ProjectLink className={s.check} project={project} aria-label={'Check it out: ' + project.title}>
                  Check it out <Arrow dir={-45} />
                </ProjectLink>
              </div>
              <ProjectLink project={project} className={s.art} aria-label={'Explore ' + project.title}>
                <Artwork project={project} />
              </ProjectLink>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}

export function Contact() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const format = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Toronto',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    const update = () => setTime(format.format(new Date()));
    update();
    const timer = setInterval(update, 15000);
    return () => clearInterval(timer);
  }, []);
  return (
    <footer id="contact" className={s.contact} data-region tabIndex={-1}>
      <div className={s.closeTitle}>
        <SandTitle />
      </div>
      <div className={s.connect} data-enter>
        <p>I’m always glad to meet curious people.</p>
        <a href="mailto:sharon@basovich.com" className={s.mail}>
          sharon@basovich.com <Arrow dir={-45} />
        </a>
      </div>
      <div className={s.endNav}>
        <span>Waterloo, Ontario&nbsp; {time}</span>
        <div>
          <a href="https://github.com/sharonbasovich" target="_blank" rel="noreferrer">
            GitHub <Arrow dir={-45} />
          </a>
          <a href="https://www.linkedin.com/in/sharon-basovich/" target="_blank" rel="noreferrer">
            LinkedIn <Arrow dir={-45} />
          </a>
          <a href="/resume.pdf" target="_blank" rel="noreferrer">
            Resume <Arrow dir={-45} />
          </a>
        </div>
        <a href="#top" aria-label="Back to top" className={s.up}>
          <Arrow dir={-90} />
        </a>
      </div>
    </footer>
  );
}
