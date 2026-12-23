import { createFileRoute } from '@tanstack/react-router';
import { Landing } from '../features/access/components/landing';
import { SeasonHome } from '../features/season/components/season-home';
import { loadSeason } from '../features/season/server-fns';
import { SurprisePresent } from '../features/surprise/components/surprise-present';
import { loadSurprise } from '../features/surprise/server-fns';

const Home = () => {
  const home = Route.useLoaderData();
  if (home === null) {
    return <Landing />;
  }
  const { season, surprise } = home;
  return (
    <>
      <SurprisePresent initial={surprise} person={season.person} />
      <SeasonHome
        person={season.person}
        unwrapped={season.unwrapped}
        view={season.view}
      />
    </>
  );
};

const loadHome = async () => {
  const [season, surprise] = await Promise.all([loadSeason(), loadSurprise()]);
  return { season, surprise };
};

export const Route = createFileRoute('/')({
  loader: ({ context }) => (context.viewer === null ? null : loadHome()),
  component: Home,
});
