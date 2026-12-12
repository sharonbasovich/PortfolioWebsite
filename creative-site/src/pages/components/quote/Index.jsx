import s from '@src/components/studio/studio.module.scss';

const quote = "I've won 16 hackathons. I'm a robotics world champion, and I'm relentlessly curious.";

export default function Quote() {
  return (
    <section className={s.quote} data-track id="about" data-region>
      <p>
        <span className={s.srOnly}>{quote}</span>
        {quote.split(' ').map((word, i) => (
          <span key={i} data-word="" aria-hidden="true" style={{ '--i': i }}>
            {word}{' '}
          </span>
        ))}
      </p>
    </section>
  );
}
