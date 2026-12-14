declare namespace App {
  namespace DTO {
    export type CountryByZoneData = {
      zoneId: number;
      zoneCode: string | null;
      zoneName: string;
      countryId: number;
      countryName: string;
      countryCode: string;
      countryFlag: string;
      currencyCode: string;
    };
    export type PriceData = {
      amount: undefined;
      compare: undefined | null;
      percentage: number | null;
    };
  }
}
