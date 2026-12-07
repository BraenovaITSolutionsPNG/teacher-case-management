import { Routes } from "@angular/router";
import { LoginComponent } from "./login.component";
import { HomeComponent } from "./home.component";
import { CaseRegisterComponent } from "./case-register.component";
import { NewCaseComponent } from "./new-case.component";
import { CaseDetailComponent } from "./case-detail.component";

export const routes: Routes = [
  { path: "", component: LoginComponent },
  { path: "login", component: LoginComponent },
  { path: "home", component: HomeComponent },
  { path: "cases", component: CaseRegisterComponent },
  { path: "cases/:id", component: CaseDetailComponent },
  { path: "new-case", component: NewCaseComponent },
  { path: "**", redirectTo: "" },
];