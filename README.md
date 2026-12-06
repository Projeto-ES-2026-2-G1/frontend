# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Categorias no mobile (F4.7)

No primeiro acesso, o app abre `/selecao-categorias`. A seleção das categorias padrão é salva no dispositivo, por identificador de login. Para rever a seleção ou gerenciar categorias personalizadas, abra **Categorias** no menu lateral do painel (`/categorias`).

Execute `npm test` para verificar o módulo de categorias. A suíte usa Vitest com a ponte SQLite e as chamadas HTTP simuladas. Para verificar a interface no aparelho, conclua o checklist, reabra o app com o mesmo login e confira a seleção salva. Depois crie, edite e exclua uma categoria personalizada em **Categorias**.
## Extrato mobile (F5.6)

No painel, abra **Histórico** ou **Ver todos** em Últimos lançamentos. A busca, os chips e o filtro de categoria e período podem ser combinados. O saldo, as receitas e as despesas acompanham a lista exibida. Toque em **Todos** para limpar o recorte.

Cada lançamento permite editar ou excluir após confirmação. Para verificar manualmente, filtre por categoria, edite o valor de um lançamento e confira os totais. Cancele uma exclusão e confira se o lançamento permanece; depois confirme a exclusão e confira a lista e o saldo novamente.

Execute `npm test` para rodar os testes do extrato, incluindo filtros, período inválido, compatibilidade das categorias e recálculo após alterações.
