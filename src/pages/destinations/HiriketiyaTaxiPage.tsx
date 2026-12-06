/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { TownTaxiTemplate } from './TownTaxiTemplate';
import { TOWNS_DATA } from './townData';
import { useApp } from '../../lib/store';
import { PageSeo } from '../../components/PageSeo';

export const HiriketiyaTaxiPage: React.FC = () => {
  const { taxiHubs } = useApp();
  const town = taxiHubs?.['hiriketiya-taxi'] || TOWNS_DATA['hiriketiya-taxi'];

  return (
    <>
      <PageSeo
        pathnameOverride="/hiriketiya-taxi"
        title="Hiriketiya Taxi Service | Private Airport Transfers & Surf Cabs – Galle Taxi"
        description="Book reliable 24/7 private taxis in Hiriketiya & Dikwella. Fixed-rate airport transfers to CMB & Mattala, surf board friendly vans, and coastal rides to Weligama, Mirissa & Galle."
        keywords="Hiriketiya taxi, Hiriketiya airport transfer, Hiriketiya to CMB airport taxi, Dikwella taxi service, Hiriketiya surf cab, Galle Taxi"
        image={town.heroImage || '/assets/aistudio/Sunset_Beach_Road_Trip_with_Surfboard_19548307.webp'}
        areaServed={[
          'Hiriketiya, Dikwella, Southern Province, Sri Lanka',
          'Hiriketiya',
          'Dikwella',
          'Tangalle',
          'Weligama',
          'Mirissa',
          'Galle',
          'Colombo Airport (CMB)',
          'Mattala Airport (HRI)',
        ]}
        town={town}
        faqs={town.faqs}
      />
      <TownTaxiTemplate town={town} />
    </>
  );
};
