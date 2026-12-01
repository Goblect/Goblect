import { component$, Slot } from '@builder.io/qwik';
import { Header } from '../components/layout/header';

export default component$(() => {
  return (
    <>
      <Header />
      <Slot />
    </>
  );
});
