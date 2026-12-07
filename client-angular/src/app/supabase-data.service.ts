import { Injectable, inject } from "@angular/core";
import { SupabaseService } from "./supabase.service";

@Injectable({ providedIn: "root" })
export class SupabaseDataService {
  private supabase = inject(SupabaseService);

  from(table: string) {
    return this.supabase.client.from(table);
  }

  async select(table: string, columns = "*") {
    const { data, error } = await this.supabase.client.from(table).select(columns);
    if (error) throw error;
    return data;
  }
}
