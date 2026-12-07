import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { SupabaseService } from "./supabase.service";

@Component({
  selector: "app-login",
  standalone: true,
  imports: [FormsModule],
  template: `
    <main style="padding:1rem;max-width:400px;margin:auto">
      <h1>Sign in</h1>
      <form (ngSubmit)="signIn()">
        <label>Email<input [(ngModel)]="email" name="email" type="email" required /></label>
        <label>Password<input [(ngModel)]="password" name="password" type="password" required /></label>
        <button type="submit">Sign in</button>
      </form>
      @if (error) {
        <p style="color:red">{{ error }}</p>
      }
    </main>
  `,
})
export class LoginComponent {
  email = "";
  password = "";
  error = "";
  constructor(private supabase: SupabaseService, private router: Router) {}
  async signIn() {
    this.error = "";
    const { error } = await this.supabase.client.auth.signInWithPassword({
      email: this.email,
      password: this.password,
    });
    if (error) {
      this.error = error.message;
      return;
    }
    this.router.navigate(["/"]);
  }
}